package service

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"os/exec"
	"reflect"
	"slices"
	"strings"
	"sync"

	"github.com/arangodb/docs/migration-tools/arangoproxy/internal/arangosh"
	"github.com/arangodb/docs/migration-tools/arangoproxy/internal/format"
	"github.com/arangodb/docs/migration-tools/arangoproxy/internal/models"
	"github.com/arangodb/docs/migration-tools/arangoproxy/internal/utils"
	"gopkg.in/yaml.v3"
)

type CommonService struct{}

var commonService = CommonService{}

// arangosh runs the example in the arangosh process of the repository and returns
// the output (the examples of a repository run one at a time)
func (service CommonService) arangosh(name, code, filepath string, repository models.Repository) string {
	return arangosh.Run(name, code, filepath, repository)
}

func (service CommonService) saveCache(request string, response models.ExampleResponse, cacheChannel chan map[string]interface{}) {
	if response.Options.SaveCache == "false" || strings.Contains(response.Output, utils.MarkerError) {
		return
	}

	cacheRequest := make(map[string]interface{})
	cacheRequest["request"] = request
	cacheRequest["response"] = response
	cacheChannel <- cacheRequest
}

type JSService struct{}

func (service JSService) Execute(request models.Example, cacheChannel chan map[string]interface{}) (res models.ExampleResponse) {
	repository, err := models.GetRepository(request.Options.Type, request.Options.Version)
	models.Logger.Debug("[%s] Chosen repository: %s", request.Options.Name, repository.Version)
	if err != nil {
		responseMsg := fmt.Sprintf("A server for version %s has not been used during generation", request.Options.Version)
		res = *models.NewExampleResponse(request.Code, responseMsg, request.Options)
		res.NoServer = true
		return
	}

	arangoshResult := commonService.arangosh(request.Options.Name, request.Code, request.Options.Position, repository)
	res = *models.NewExampleResponse(request.Code, arangoshResult, request.Options)

	commonService.saveCache(request.Base64Request, res, cacheChannel)

	return
}

type CurlService struct{}

var curlFormatter = format.CurlFormatter{}

func (service CurlService) Execute(request models.Example, cacheChannel chan map[string]interface{}) (res models.ExampleResponse, err error) {
	commands := curlFormatter.FormatCommand(request.Code)

	repository, err := models.GetRepository(request.Options.Type, request.Options.Version)
	models.Logger.Debug("[%s] Chosen repository: %s", request.Options.Name, repository.Version)
	if err != nil {
		responseMsg := fmt.Sprintf("A server for version %s has not been used during generation", request.Options.Version)
		res = *models.NewExampleResponse(request.Code, responseMsg, request.Options)
		res.NoServer = true
		return
	}

	arangoshResult := commonService.arangosh(request.Options.Name, commands, request.Options.Position, repository)

	curlRequest, curlOutput, err := curlFormatter.FormatCurlOutput(arangoshResult, string(request.Options.Render))
	if err != nil {
		return
	}

	res = *models.NewExampleResponse(curlRequest, curlOutput, request.Options)

	commonService.saveCache(request.Base64Request, res, cacheChannel)

	return
}

type AQLService struct{}

var AQLFormatter = format.AQLFormatter{}

func (service AQLService) Execute(request models.Example, cacheChannel chan map[string]interface{}) (res models.AQLResponse) {
	commands := AQLFormatter.FormatRequestCode(request.Code, request.Options.BindVars, request.Options.QueryOptions, request.Options.Explain)

	repository, err := models.GetRepository(request.Options.Type, request.Options.Version)
	models.Logger.Debug("[%s] Chosen repository: %s", request.Options.Name, repository.Version)
	if err != nil {
		responseMsg := fmt.Sprintf("A server for version %s has not been used during generation", request.Options.Version)
		res.ExampleResponse.Input, res.ExampleResponse.Options, res.ExampleResponse.Output = request.Code, request.Options, responseMsg
		res.NoServer = true
		return
	}

	if request.Options.Dataset != "" {
		createDSCmd := models.Datasets[request.Options.Dataset].Create
		removeDSCmd := models.Datasets[request.Options.Dataset].Remove
		commands = removeDSCmd + "\n" + createDSCmd + "\n" + commands + "\n" + removeDSCmd
	}

	arangoshResult := commonService.arangosh(request.Options.Name, commands, request.Options.Position, repository)

	res.ExampleResponse.Input, res.ExampleResponse.Options = request.Code, request.Options

	arangoshResult, res.ExampleResponse.Warnings = arangosh.ExtractWarnings(arangoshResult)

	if strings.Contains(string(request.Options.Render), "output") {
		res.ExampleResponse.Output = fmt.Sprintf("%s\n%s", res.Output, arangoshResult)
	}

	models.FormatResponse(&res.ExampleResponse)
	res.BindVars = request.Options.BindVars

	commonService.saveCache(request.Base64Request, res.ExampleResponse, cacheChannel)

	return
}

// The ArangoDB API versions (like v0, v1, experimental) are data-driven: each
// docs version lists the ones it supports in the allowedAPIVersions field of
// site/data/versions.yaml. Every API version name used there needs a tags file
// site/data/openapi_tags/arangodb_<API-version>.yaml, and the assembled
// specifications are written to site/data/<version>/openapi-<API-version>.json

// The unversioned API (no path prefix)
const arangoDBAPIVersionUnprefixed = "v0"

// arangoDBAPIVersionPrefix returns the path prefix of an ArangoDB API version,
// e.g. /_arango/v1 for v1 and nothing for v0
func arangoDBAPIVersionPrefix(apiVersion string) string {
	if apiVersion == arangoDBAPIVersionUnprefixed {
		return ""
	}
	return "/_arango/" + apiVersion
}

// arangoDBOpenapiFileName returns the name of the OpenAPI file of an ArangoDB API version
func arangoDBOpenapiFileName(apiVersion string) string {
	return fmt.Sprintf("openapi-%s.json", apiVersion)
}

// arangoDBMapKey returns the key for OpenapiGlobalMap and OpenapiSpecCounter
func arangoDBMapKey(pageVersion, apiVersion string) string {
	return pageVersion + "_" + apiVersion
}

// Specs of other services (Service-Name header) are assembled per product
// version if they are documented in versioned content (Page-Version header),
// e.g. the cypher2aql service of the Contextual Data Platform 4.x. The key for
// OpenapiServiceMap and OpenapiSpecCounter is then <service>@<version> and the
// file site/data/<service>/openapi-<version>.json, otherwise <service> and
// site/data/<service>/openapi.json

// serviceMapKey returns the key for OpenapiServiceMap and OpenapiSpecCounter
func serviceMapKey(serviceName, pageVersion string) string {
	if pageVersion == "" {
		return serviceName
	}
	return serviceName + "@" + pageVersion
}

// serviceOpenapiFile returns the directory and file path of the OpenAPI file
// of a service map key (see serviceMapKey)
func serviceOpenapiFile(serviceKey string) (string, string) {
	serviceName, pageVersion, versioned := strings.Cut(serviceKey, "@")
	dir := "/home/site/data/" + serviceName
	if !versioned {
		return dir, dir + "/openapi.json"
	}
	return dir, fmt.Sprintf("%s/openapi-%s.json", dir, pageVersion)
}

// The allowedAPIVersions per docs version name from site/data/versions.yaml
var arangoDBAllowedAPIVersions map[string][]string

// All API versions used in site/data/versions.yaml, in order of first occurrence
var arangoDBKnownAPIVersions []string

type OpenapiService struct{}

var OpenapiFormatter = format.OpenapiFormatter{}
var OpenapiGlobalMap map[string]interface{}  // key: "version_apiVersion" e.g. "3.12_v0"
var OpenapiServiceMap map[string]interface{} // key: service name (e.g. "cypher2aql")
var OpenapiGlobalMapMutex sync.RWMutex
var OpenapiServiceMapMutex sync.RWMutex
var OpenapiPendingSpecs sync.WaitGroup
var OpenapiSpecCounter map[string]int // key: "version_apiVersion" or "service_name"
var OpenapiSpecCounterMutex sync.Mutex
var OpenapiRejectedSpecs int
var OpenapiRejectedSpecsMutex sync.Mutex
var OpenapiSpecError error
var OpenapiSpecErrorMutex sync.Mutex
var OpenapiValidationError error
var OpenapiValidationErrorMutex sync.Mutex
var Versions map[string][]models.Version
var openapiServicesConfig map[string]interface{}            // service name -> baseInfo from openapi_services.yaml
var arangoDBTagsByAPIVersion map[string][]map[string]string // API version -> tags from arangodb_<API-version>.yaml

func loadTagsFile(path string) ([]map[string]string, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}
	var tags []map[string]string
	if err := yaml.Unmarshal(data, &tags); err != nil {
		return nil, err
	}
	return tags, nil
}

func init() {
	OpenapiGlobalMap = make(map[string]interface{})
	OpenapiServiceMap = make(map[string]interface{})
	OpenapiSpecCounter = make(map[string]int)
	Versions = models.LoadVersions()

	// The API versions per ArangoDB docs version (allowedAPIVersions in versions.yaml)
	arangoDBAllowedAPIVersions = make(map[string][]string)
	knownAPIVersions := make(map[string]bool)
	for _, v := range Versions["/arangodb/"] {
		if len(v.AllowedAPIVersions) == 0 {
			models.Logger.Printf("[ERROR] Version %s in versions.yaml has no allowedAPIVersions", v.Name)
			os.Exit(1)
		}
		arangoDBAllowedAPIVersions[v.Name] = v.AllowedAPIVersions
		for _, apiVersion := range v.AllowedAPIVersions {
			if !knownAPIVersions[apiVersion] {
				knownAPIVersions[apiVersion] = true
				arangoDBKnownAPIVersions = append(arangoDBKnownAPIVersions, apiVersion)
			}
		}
	}

	// Load service base info from openapi_services.yaml
	servicesConfigPath := "/home/site/data/openapi_services.yaml"
	servicesConfigData, err := os.ReadFile(servicesConfigPath)
	if err != nil {
		models.Logger.Printf("[ERROR] Opening openapi_services.yaml: %s", err.Error())
		os.Exit(1)
	}
	if err := yaml.Unmarshal(servicesConfigData, &openapiServicesConfig); err != nil {
		models.Logger.Printf("[ERROR] Parsing openapi_services.yaml: %s", err.Error())
		os.Exit(1)
	}

	// Load ArangoDB OpenAPI tags per API version from site/data/openapi_tags/
	arangoDBTagsByAPIVersion = make(map[string][]map[string]string)
	for _, apiVersion := range arangoDBKnownAPIVersions {
		tagsPath := fmt.Sprintf("/home/site/data/openapi_tags/arangodb_%s.yaml", apiVersion)
		tags, err := loadTagsFile(tagsPath)
		if err != nil {
			models.Logger.Printf("[ERROR] Opening %s: %s", tagsPath, err.Error())
			os.Exit(1)
		}
		arangoDBTagsByAPIVersion[apiVersion] = tags
	}

	arangodbBase, _ := openapiServicesConfig["arangodb"].(map[string]interface{})
	if arangodbBase == nil {
		arangodbBase = make(map[string]interface{})
	}

	models.Logger.Debug("[OpenapiService.init] Initializing OpenAPI maps for ArangoDB versions and API versions...")

	upstreamBranches := models.LoadUpstreamBranches()

	for key, versionList := range Versions {
		if key != "/arangodb/" {
			continue
		}
		for _, version := range versionList {
			// The LICENSE file of the arangodb/arangodb branch the version is based
			// on (branch in .circleci/upstream.yaml, e.g. devel for the version in
			// development), else of the branch with the version name
			licenseBranch, ok := upstreamBranches[version.Name]
			if !ok {
				models.Logger.Printf("[WARNING] No branch for version %s in .circleci/upstream.yaml, linking the LICENSE file of branch %s", version.Name, version.Name)
				licenseBranch = version.Name
			}
			license := map[string]interface{}{
				"name": "Business Source License 1.1",
				"url":  fmt.Sprintf("https://github.com/arangodb/arangodb/blob/%s/LICENSE", licenseBranch),
			}
			if version.Name == "3.10" || version.Name == "3.11" {
				license["name"] = "Apache 2.0"
			}
			for _, apiVersion := range arangoDBAllowedAPIVersions[version.Name] {
				mapKey := arangoDBMapKey(version.Name, apiVersion)
				models.Logger.Debug("[OpenapiService.init] Creating OpenAPI map for version: %s API version: %s", version.Name, apiVersion)
				infoVersion := fmt.Sprintf("%s (API %s)", version.Version, apiVersion)
				info := map[string]interface{}{
					"title":   arangodbBase["title"],
					"summary": arangodbBase["summary"],
					"version": infoVersion,
					"license": license,
					"contact": arangodbBase["contact"],
				}
				if info["title"] == nil {
					info["title"] = "ArangoDB Core API"
				}
				if info["summary"] == nil {
					info["summary"] = "The HTTP API of the ArangoDB Core Database System"
				}
				if info["contact"] == nil {
					info["contact"] = map[string]interface{}{"name": "ArangoDB Inc.", "url": "https://arango.ai"}
				}
				specCopy := map[string]interface{}{
					"openapi":      "3.1.0",
					"info":         info,
					"paths":        make(map[string]interface{}),
					"tags":         arangoDBTagsByAPIVersion[apiVersion],
					"externalDocs": arangodbBase["externalDocs"],
				}
				if specCopy["externalDocs"] == nil {
					specCopy["externalDocs"] = map[string]interface{}{
						"description": "Arango Documentation",
						"url":         "https://docs.arango.ai",
					}
				}
				OpenapiGlobalMap[mapKey] = specCopy
			}
		}
	}
}

func firstSpecPath(spec map[string]interface{}) string {
	if paths, ok := spec["paths"].(map[string]interface{}); ok {
		for p := range paths {
			return p
		}
	}
	return "<unknown>"
}

func (service OpenapiService) ProcessOpenapiSpec(spec map[string]interface{}, headers http.Header, globalOpenapiChannel chan map[string]interface{}) {
	summary := strings.TrimLeft(headers.Get("Endpoint-Title"), "# ")
	pageVersion := headers.Get("Page-Version")
	// The versioned product of the page (e.g. arangodb), empty for unversioned content
	pageProduct := headers.Get("Page-Product")
	serviceName := headers.Get("Service-Name")
	apiVersionsRaw := headers.Get("API-Versions")

	OpenapiFormatter.EditDescriptions(spec)
	if leftovers := OpenapiFormatter.LeftoverShortcodes(spec); len(leftovers) > 0 {
		models.Logger.Printf("[ERROR] Unsupported Hugo shortcode(s) %s in openapi spec, endpoint: %s, summary: %s", strings.Join(leftovers, " "), firstSpecPath(spec), summary)
		OpenapiSpecErrorMutex.Lock()
		if OpenapiSpecError == nil {
			OpenapiSpecError = fmt.Errorf("unsupported Hugo shortcode(s) %s in openapi spec, endpoint: %s, summary: %s", strings.Join(leftovers, " "), firstSpecPath(spec), summary)
		}
		OpenapiSpecErrorMutex.Unlock()
		return
	}

	var apiVersions []string
	if serviceName == "arangodb" || serviceName == "" {
		serviceName = "arangodb"
		if err := json.Unmarshal([]byte(apiVersionsRaw), &apiVersions); err != nil || len(apiVersions) == 0 {
			models.Logger.Printf("[ERROR] ArangoDB openapi spec missing or invalid API-Versions header (JSON array): %s, endpoint: %s, summary: %s", apiVersionsRaw, firstSpecPath(spec), summary)
			OpenapiSpecErrorMutex.Lock()
			if OpenapiSpecError == nil {
				OpenapiSpecError = fmt.Errorf("ArangoDB openapi spec missing or invalid API-Versions header, endpoint: %s, summary: %s", firstSpecPath(spec), summary)
			}
			OpenapiSpecErrorMutex.Unlock()
			return
		}
		if pageProduct != "" && pageProduct != "arangodb" {
			models.Logger.Printf("[ERROR] ArangoDB openapi spec in content of another product (%s %s), endpoint: %s, summary: %s", pageProduct, pageVersion, firstSpecPath(spec), summary)
			OpenapiSpecErrorMutex.Lock()
			if OpenapiSpecError == nil {
				OpenapiSpecError = fmt.Errorf("ArangoDB openapi spec in content of another product (%s %s), endpoint: %s, summary: %s", pageProduct, pageVersion, firstSpecPath(spec), summary)
			}
			OpenapiSpecErrorMutex.Unlock()
			return
		}
		if pageVersion == "" {
			models.Logger.Printf("[ERROR] ArangoDB openapi spec missing Page-Version header, endpoint: %s, summary: %s", firstSpecPath(spec), summary)
			OpenapiSpecErrorMutex.Lock()
			if OpenapiSpecError == nil {
				OpenapiSpecError = fmt.Errorf("ArangoDB openapi spec missing Page-Version header, endpoint: %s, summary: %s", firstSpecPath(spec), summary)
			}
			OpenapiSpecErrorMutex.Unlock()
			return
		}
	}

	specPaths := spec["paths"].(map[string]interface{})
	path := reflect.ValueOf(specPaths).MapKeys()[0].String()
	method := reflect.ValueOf(specPaths[path].(map[string]interface{})).MapKeys()[0].String()
	methodEntry := specPaths[path].(map[string]interface{})[method].(map[string]interface{})
	methodEntry["summary"] = summary

	if serviceName != "arangodb" {
		// Non-ArangoDB service: one spec per service and product version
		OpenapiPendingSpecs.Add(1)
		globalOpenapiChannel <- map[string]interface{}{
			"_target":     "service",
			"serviceName": serviceName,
			"serviceKey":  serviceMapKey(serviceName, pageVersion),
			"spec":        spec,
		}
		models.Logger.Debug("[ProcessOpenapiSpec] Received spec for service '%s' (version '%s'): %s %s", serviceName, pageVersion, strings.ToUpper(method), path)
		return
	}

	// ArangoDB: one spec per (pageVersion, apiVersion) with path prefix for v1/experimental.
	// Only add to API versions that exist for this page version (e.g. 3.10 has no v1).
	acceptedVersions := 0
	for _, av := range apiVersions {
		if !slices.Contains(arangoDBKnownAPIVersions, av) {
			models.Logger.Printf("[ERROR] Unknown ArangoDB API version %q (expected one of %v from versions.yaml) in %s endpoint %s %s (%s)", av, arangoDBKnownAPIVersions, pageVersion, strings.ToUpper(method), path, summary)
			OpenapiSpecErrorMutex.Lock()
			if OpenapiSpecError == nil {
				OpenapiSpecError = fmt.Errorf("unknown ArangoDB API version %q (expected one of %v from versions.yaml) in %s endpoint %s %s (%s)", av, arangoDBKnownAPIVersions, pageVersion, strings.ToUpper(method), path, summary)
			}
			OpenapiSpecErrorMutex.Unlock()
			return
		}
		if !slices.Contains(arangoDBAllowedAPIVersions[pageVersion], av) {
			models.Logger.Debug("[ProcessOpenapiSpec] Skipping API version %s for page version %s (not supported)", av, pageVersion)
			continue
		}
		acceptedVersions++
		prefix := arangoDBAPIVersionPrefix(av)
		prefixedPath := path
		if prefix != "" {
			prefixedPath = prefix + path
		}
		// Copy spec and set the single path (prefixed) for this API version
		specCopy := copySpecWithSinglePath(spec, prefixedPath)
		OpenapiSpecCounterMutex.Lock()
		mapKey := arangoDBMapKey(pageVersion, av)
		if _, exists := OpenapiSpecCounter[mapKey]; !exists {
			OpenapiSpecCounter[mapKey] = 0
		}
		OpenapiSpecCounter[mapKey]++
		specNum := OpenapiSpecCounter[mapKey]
		OpenapiSpecCounterMutex.Unlock()
		models.Logger.Debug("[ProcessOpenapiSpec #%s %d] Received spec for version '%s' API %s: %s %s", mapKey, specNum, pageVersion, av, strings.ToUpper(method), prefixedPath)
		OpenapiPendingSpecs.Add(1)
		globalOpenapiChannel <- map[string]interface{}{
			"_target":    "arangodb",
			"version":    pageVersion,
			"apiVersion": av,
			"spec":       specCopy,
		}
	}
	if acceptedVersions == 0 {
		models.Logger.Printf("[ERROR] None of the requested apiVersions %v are allowed for page version %s (endpoint: %s %s)", apiVersions, pageVersion, strings.ToUpper(method), path)
		OpenapiSpecErrorMutex.Lock()
		if OpenapiSpecError == nil {
			OpenapiSpecError = fmt.Errorf("none of the requested apiVersions %v are allowed for page version %s (endpoint: %s %s)", apiVersions, pageVersion, strings.ToUpper(method), path)
		}
		OpenapiSpecErrorMutex.Unlock()
	}
}

// methodEntriesEqual reports whether two OpenAPI operation objects (method entries) describe the same endpoint.
// Used to treat repeated proxy calls for the same block as a no-op instead of a duplicate error.
func methodEntriesEqual(a, b map[string]interface{}) bool {
	ja, errA := json.Marshal(a)
	jb, errB := json.Marshal(b)
	if errA != nil || errB != nil {
		return false
	}
	return bytes.Equal(ja, jb)
}

// copySpecWithSinglePath returns a new spec map with paths containing only the given path (same method/operation as original).
func copySpecWithSinglePath(spec map[string]interface{}, singlePath string) map[string]interface{} {
	origPaths := spec["paths"].(map[string]interface{})
	origPath := reflect.ValueOf(origPaths).MapKeys()[0].String()
	newPaths := map[string]interface{}{
		singlePath: origPaths[origPath],
	}
	return map[string]interface{}{
		"openapi":      spec["openapi"],
		"info":         spec["info"],
		"paths":        newPaths,
		"tags":         spec["tags"],
		"externalDocs": spec["externalDocs"],
	}
}

func (service OpenapiService) AddSpecToGlobalSpec(chnl chan map[string]interface{}) error {
	operationIdMap := make(map[string]bool)
	errorEncountered := false
	for payload := range chnl {
		target, _ := payload["_target"].(string)
		switch target {
		case "service":
			serviceName, _ := payload["serviceName"].(string)
			serviceKey, _ := payload["serviceKey"].(string)
			spec, _ := payload["spec"].(map[string]interface{})
			if serviceName == "" || serviceKey == "" || spec == nil {
				OpenapiPendingSpecs.Done()
				continue
			}
			if err := service.addServiceSpec(serviceName, serviceKey, spec, &operationIdMap, &errorEncountered); err != nil {
				OpenapiSpecErrorMutex.Lock()
				if OpenapiSpecError == nil {
					OpenapiSpecError = err
				}
				OpenapiSpecErrorMutex.Unlock()
			}
			OpenapiPendingSpecs.Done()
			continue
		case "arangodb":
			// fall through to existing arangodb logic with composite key
		default:
			OpenapiPendingSpecs.Done()
			continue
		}

		versionStr, _ := payload["version"].(string)
		apiVersion, _ := payload["apiVersion"].(string)
		openapiSpec, _ := payload["spec"].(map[string]interface{})
		if openapiSpec == nil {
			OpenapiPendingSpecs.Done()
			continue
		}
		mapKey := arangoDBMapKey(versionStr, apiVersion)
		specPaths := openapiSpec["paths"].(map[string]interface{})
		path := reflect.ValueOf(specPaths).MapKeys()[0].String()
		method := reflect.ValueOf(specPaths[path].(map[string]interface{})).MapKeys()[0].String()

		models.Logger.Debug("[AddSpecToGlobalSpec] Processing path %s %s for %s", strings.ToUpper(method), path, mapKey)

		OpenapiGlobalMapMutex.Lock()

		versionMap, versionExists := OpenapiGlobalMap[mapKey]
		if !versionExists {
			errorEncountered = true
			models.Logger.Printf("[ERROR] Key %s not found in OpenapiGlobalMap. Available: %v",
				mapKey, reflect.ValueOf(OpenapiGlobalMap).MapKeys())
			OpenapiRejectedSpecsMutex.Lock()
			OpenapiRejectedSpecs++
			OpenapiRejectedSpecsMutex.Unlock()
			OpenapiSpecErrorMutex.Lock()
			if OpenapiSpecError == nil {
				OpenapiSpecError = fmt.Errorf("key %s not found in OpenapiGlobalMap", mapKey)
			}
			OpenapiSpecErrorMutex.Unlock()
			OpenapiGlobalMapMutex.Unlock()
			OpenapiPendingSpecs.Done()
			continue
		}

		versionMapTyped := versionMap.(map[string]interface{})
		pathsMap := versionMapTyped["paths"].(map[string]interface{})
		newMethodEntry := specPaths[path].(map[string]interface{})[method].(map[string]interface{})

		// If this path+method already exists, only error when the endpoint description differs.
		// Identical entries can occur when Hugo calls the proxy multiple times for the same block (e.g. cache key differs by context).
		if existingPath, pathExists := pathsMap[path]; pathExists {
			existingPathMap := existingPath.(map[string]interface{})
			if methodEntry, methodExists := existingPathMap[method]; methodExists {
				if methodEntriesEqual(methodEntry.(map[string]interface{}), newMethodEntry) {
					OpenapiGlobalMapMutex.Unlock()
					OpenapiPendingSpecs.Done()
					continue
				}
				errorEncountered = true
				errorMsg := fmt.Sprintf("Method %s already exists for path '%s' in %s (and the endpoint description is not identical)", strings.ToUpper(method), path, mapKey)
				models.Logger.Printf("[ERROR] %s", errorMsg)
				methodJson, _ := json.MarshalIndent(methodEntry, "", "  ")
				newMethodJson, _ := json.MarshalIndent(newMethodEntry, "", "  ")
				models.Logger.Printf("--- Existing endpoint %s\n%s\n--- Conflicting endpoint %s\n%s\n%s",
					strings.Repeat("-", 58), string(methodJson),
					strings.Repeat("-", 55), string(newMethodJson),
					strings.Repeat("-", 80))
				OpenapiSpecErrorMutex.Lock()
				if OpenapiSpecError == nil {
					OpenapiSpecError = fmt.Errorf("%s", errorMsg)
				}
				OpenapiSpecErrorMutex.Unlock()
				OpenapiGlobalMapMutex.Unlock()
				OpenapiPendingSpecs.Done()
				continue
			}
		}

		operationId, _ := newMethodEntry["operationId"].(string)
		opAndVersion := fmt.Sprintf("%s (%s)", operationId, mapKey)
		if _, operationIdExists := operationIdMap[opAndVersion]; operationIdExists {
			errorEncountered = true
			models.Logger.Printf("[ERROR] Duplicate operationId %s", opAndVersion)
			OpenapiSpecErrorMutex.Lock()
			if OpenapiSpecError == nil {
				OpenapiSpecError = fmt.Errorf("duplicate operationId: %s", opAndVersion)
			}
			OpenapiSpecErrorMutex.Unlock()
		} else {
			operationIdMap[opAndVersion] = true
		}

		if existingPath, pathExists := pathsMap[path]; pathExists {
			existingPathMap := existingPath.(map[string]interface{})
			existingPathMap[method] = newMethodEntry
		} else {
			pathsMap[path] = specPaths[path]
		}

		OpenapiGlobalMapMutex.Unlock()
		OpenapiPendingSpecs.Done()
	}
	if errorEncountered {
		models.Logger.Error("OpenAPI", "", "Conflicting OpenAPI specifications", "", "See the arangoproxy log for the conflicting endpoints")
		return fmt.Errorf("OpenAPI specification conflicts detected")
	}
	return nil
}

func (service OpenapiService) addServiceSpec(serviceName, serviceKey string, spec map[string]interface{}, operationIdMap *map[string]bool, errorEncountered *bool) error {
	specPaths := spec["paths"].(map[string]interface{})
	path := reflect.ValueOf(specPaths).MapKeys()[0].String()
	method := reflect.ValueOf(specPaths[path].(map[string]interface{})).MapKeys()[0].String()
	newMethodEntry := specPaths[path].(map[string]interface{})[method]

	OpenapiServiceMapMutex.Lock()
	defer OpenapiServiceMapMutex.Unlock()

	existing, ok := OpenapiServiceMap[serviceKey]
	if !ok {
		baseInfo, _ := openapiServicesConfig[serviceName].(map[string]interface{})
		info := map[string]interface{}{
			"title":   serviceName + " API",
			"version": "1.0.0",
		}
		if baseInfo != nil {
			if t := baseInfo["title"]; t != nil {
				info["title"] = t
			}
			if v := baseInfo["version"]; v != nil {
				info["version"] = v
			}
			if c := baseInfo["contact"]; c != nil {
				info["contact"] = c
			}
			if s := baseInfo["summary"]; s != nil {
				info["summary"] = s
			}
		}
		tags := []map[string]string{}
		tagsPath := fmt.Sprintf("/home/site/data/openapi_tags/%s.yaml", serviceName)
		if loaded, err := loadTagsFile(tagsPath); err == nil {
			tags = loaded
		}
		externalDocs := map[string]interface{}{}
		if baseInfo != nil && baseInfo["externalDocs"] != nil {
			if ed, ok := baseInfo["externalDocs"].(map[string]interface{}); ok {
				externalDocs = ed
			} else if ed, ok := baseInfo["externalDocs"].(map[interface{}]interface{}); ok {
				for k, v := range ed {
					if sk, ok := k.(string); ok {
						externalDocs[sk] = v
					}
				}
			}
		}
		OpenapiServiceMap[serviceKey] = map[string]interface{}{
			"openapi":      "3.1.0",
			"info":         info,
			"paths":        make(map[string]interface{}),
			"tags":         tags,
			"externalDocs": externalDocs,
		}
		OpenapiSpecCounterMutex.Lock()
		OpenapiSpecCounter[serviceKey] = 0
		OpenapiSpecCounterMutex.Unlock()
		existing = OpenapiServiceMap[serviceKey]
	}
	OpenapiSpecCounterMutex.Lock()
	OpenapiSpecCounter[serviceKey]++
	OpenapiSpecCounterMutex.Unlock()
	serviceSpec := existing.(map[string]interface{})
	pathsMap := serviceSpec["paths"].(map[string]interface{})

	operationId, _ := newMethodEntry.(map[string]interface{})["operationId"].(string)
	opKey := fmt.Sprintf("%s (%s)", operationId, serviceKey)
	if _, exists := (*operationIdMap)[opKey]; exists {
		*errorEncountered = true
		OpenapiSpecErrorMutex.Lock()
		if OpenapiSpecError == nil {
			OpenapiSpecError = fmt.Errorf("duplicate operationId: %s", opKey)
		}
		OpenapiSpecErrorMutex.Unlock()
		return nil
	}
	(*operationIdMap)[opKey] = true

	if existingPath, pathExists := pathsMap[path]; pathExists {
		existingPathMap := existingPath.(map[string]interface{})
		if _, methodExists := existingPathMap[method]; methodExists {
			*errorEncountered = true
			return fmt.Errorf("method %s already exists for path %s in service %s", strings.ToUpper(method), path, serviceKey)
		}
		existingPathMap[method] = newMethodEntry
	} else {
		pathsMap[path] = specPaths[path]
	}
	return nil
}

func (service OpenapiService) ValidateOpenapiGlobalSpec() error {
	// NOTE: Do not reset OpenapiSpecError here — it is set during ProcessOpenapiSpec
	// (the Hugo build phase) and must survive until checked at the end of this function.

	OpenapiValidationErrorMutex.Lock()
	OpenapiValidationError = nil
	OpenapiValidationErrorMutex.Unlock()

	OpenapiSpecCounterMutex.Lock()
	totalSpecs := 0
	for _, count := range OpenapiSpecCounter {
		totalSpecs += count
	}
	OpenapiSpecCounterMutex.Unlock()

	models.Logger.Debug("[ValidateOpenapiGlobalSpec] Waiting for %d pending specs to be processed...", totalSpecs)
	OpenapiPendingSpecs.Wait()
	models.Logger.Debug("[ValidateOpenapiGlobalSpec] All specs processed. Starting validation...")

	var wg sync.WaitGroup
	models.Logger.Summary("\n## OpenAPI validation\n")

	OpenapiGlobalMapMutex.RLock()
	totalEndpoints := 0
	for mapKey := range OpenapiGlobalMap {
		spec := OpenapiGlobalMap[mapKey].(map[string]interface{})
		pathsMap := spec["paths"].(map[string]interface{})
		versionEndpoints := 0
		for _, pathValue := range pathsMap {
			pathMethods := pathValue.(map[string]interface{})
			versionEndpoints += len(pathMethods)
		}
		OpenapiSpecCounterMutex.Lock()
		received := OpenapiSpecCounter[mapKey]
		OpenapiSpecCounterMutex.Unlock()
		models.Logger.Debug("[ValidateOpenapiGlobalSpec] %s: received %d specs, %d endpoints", mapKey, received, versionEndpoints)
		totalEndpoints += versionEndpoints
	}
	models.Logger.Debug("[ValidateOpenapiGlobalSpec] Total ArangoDB endpoints: %d (total specs: %d, rejected: %d)", totalEndpoints, totalSpecs, OpenapiRejectedSpecs)
	OpenapiGlobalMapMutex.RUnlock()

	// Validate ArangoDB: one file per (version, API version), e.g. 3.12/openapi-v0.json
	for key, versionList := range Versions {
		if key != "/arangodb/" {
			continue
		}
		for _, version := range versionList {
			for _, apiVersion := range arangoDBAllowedAPIVersions[version.Name] {
				mapKey := arangoDBMapKey(version.Name, apiVersion)
				wg.Add(1)
				go service.ValidateArangoDBFile(version.Name, apiVersion, mapKey, &wg)
			}
		}
		wg.Wait()
	}

	// Validate other services: one file per service (and product version) in
	// site/data/<Service-Name>/, see serviceOpenapiFile
	OpenapiServiceMapMutex.RLock()
	serviceKeys := make([]string, 0, len(OpenapiServiceMap))
	for key := range OpenapiServiceMap {
		serviceKeys = append(serviceKeys, key)
	}
	OpenapiServiceMapMutex.RUnlock()
	for _, serviceKey := range serviceKeys {
		wg.Add(1)
		go service.ValidateServiceFile(serviceKey, &wg)
	}
	wg.Wait()

	OpenapiSpecErrorMutex.Lock()
	specError := OpenapiSpecError
	OpenapiSpecErrorMutex.Unlock()

	OpenapiValidationErrorMutex.Lock()
	validationError := OpenapiValidationError
	OpenapiValidationErrorMutex.Unlock()

	if specError != nil {
		return specError
	}
	return validationError
}

func (service OpenapiService) ValidateArangoDBFile(version string, apiVersion string, mapKey string, wg *sync.WaitGroup) error {
	defer wg.Done()

	fileName := arangoDBOpenapiFileName(apiVersion)
	dir := "/home/site/data/" + version
	path := dir + "/" + fileName

	OpenapiGlobalMapMutex.RLock()
	spec, exists := OpenapiGlobalMap[mapKey]
	OpenapiGlobalMapMutex.RUnlock()
	if !exists {
		return nil
	}
	specMap := spec.(map[string]interface{})
	file, _ := json.MarshalIndent(specMap, "", " ")

	if err := os.MkdirAll(dir, 0755); err != nil {
		OpenapiValidationErrorMutex.Lock()
		if OpenapiValidationError == nil {
			OpenapiValidationError = err
		}
		OpenapiValidationErrorMutex.Unlock()
		return err
	}
	if err := os.WriteFile(path, file, 0644); err != nil {
		models.Logger.Printf("[ERROR] Failed to write file %s: %v", path, err)
		OpenapiValidationErrorMutex.Lock()
		if OpenapiValidationError == nil {
			OpenapiValidationError = err
		}
		OpenapiValidationErrorMutex.Unlock()
		return err
	}

	cmd := exec.Command("swagger-cli", "validate", path)
	var out, er bytes.Buffer
	cmd.Stdout = &out
	cmd.Stderr = &er
	err := cmd.Run()
	models.Logger.Printf("%s\n%s", out.String(), er.String())

	if err != nil {
		if exitError, ok := err.(*exec.ExitError); ok {
			models.Logger.Error("OpenAPI", version, fileName, "", fmt.Sprintf("swagger-cli validation failed (exit code %d):\n%s", exitError.ExitCode(), er.String()))
			models.Logger.Summary("- %s %s ❌", version, fileName)
		} else {
			models.Logger.Printf("[ERROR] swagger-cli failed for %s/%s: %v\nstdout: %s\nstderr: %s", version, fileName, err, out.String(), er.String())
		}
		OpenapiValidationErrorMutex.Lock()
		if OpenapiValidationError == nil {
			OpenapiValidationError = fmt.Errorf("swagger-cli validation failed for %s/%s: %w", version, fileName, err)
		}
		OpenapiValidationErrorMutex.Unlock()
	} else {
		models.Logger.Summary("- %s %s ✓", version, fileName)
	}
	return err
}

func (service OpenapiService) ValidateServiceFile(serviceName string, wg *sync.WaitGroup) error {
	defer wg.Done()

	// serviceName is a map key: <service> or <service>@<version>
	dir, path := serviceOpenapiFile(serviceName)

	OpenapiServiceMapMutex.RLock()
	spec, exists := OpenapiServiceMap[serviceName]
	OpenapiServiceMapMutex.RUnlock()
	if !exists {
		return nil
	}
	file, _ := json.MarshalIndent(spec.(map[string]interface{}), "", " ")

	if err := os.MkdirAll(dir, 0755); err != nil {
		OpenapiValidationErrorMutex.Lock()
		if OpenapiValidationError == nil {
			OpenapiValidationError = err
		}
		OpenapiValidationErrorMutex.Unlock()
		return err
	}
	if err := os.WriteFile(path, file, 0644); err != nil {
		models.Logger.Printf("[ERROR] Failed to write file %s: %v", path, err)
		OpenapiValidationErrorMutex.Lock()
		if OpenapiValidationError == nil {
			OpenapiValidationError = err
		}
		OpenapiValidationErrorMutex.Unlock()
		return err
	}

	cmd := exec.Command("swagger-cli", "validate", path)
	var out, er bytes.Buffer
	cmd.Stdout = &out
	cmd.Stderr = &er
	err := cmd.Run()
	models.Logger.Printf("%s\n%s", out.String(), er.String())

	if err != nil {
		if exitError, ok := err.(*exec.ExitError); ok {
			models.Logger.Error("OpenAPI", "", serviceName, "", fmt.Sprintf("swagger-cli validation failed (exit code %d):\n%s", exitError.ExitCode(), er.String()))
			models.Logger.Summary("- %s ❌", serviceName)
		} else {
			models.Logger.Printf("[ERROR] swagger-cli failed for service %s: %v\nstdout: %s\nstderr: %s", serviceName, err, out.String(), er.String())
		}
		OpenapiValidationErrorMutex.Lock()
		if OpenapiValidationError == nil {
			OpenapiValidationError = fmt.Errorf("swagger-cli validation failed for service %s: %w", serviceName, err)
		}
		OpenapiValidationErrorMutex.Unlock()
	} else {
		models.Logger.Summary("- %s ✓", serviceName)
	}
	return err
}
