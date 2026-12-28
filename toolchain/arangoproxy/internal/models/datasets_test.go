package models

import (
	"strings"
	"testing"
)

func TestLoadDatasets(t *testing.T) {
	if err := LoadDatasets("../../../../site/data/datasets.yaml"); err != nil {
		t.Fatalf("LoadDatasets() failed: %s", err)
	}
	if len(Datasets) == 0 {
		t.Error("LoadDatasets() found no datasets")
	}
}

func TestDatasetWrap(t *testing.T) {
	dataset := Dataset{Create: "db._create(\"c\");\ndb.c.save([\n  { a: 1 }\n]);\n", Remove: "db._drop(\"c\");\n"}
	got := dataset.Wrap("QUERY")
	want := strings.Join([]string{
		"~(function () {", "~db._drop(\"c\");", "~})();",
		"~(function () {", "~db._create(\"c\");", "~db.c.save([", "~  { a: 1 }", "~]);", "~})();",
		"QUERY",
		"~(function () {", "~db._drop(\"c\");", "~})();",
	}, "\n")
	if got != want {
		t.Errorf("Wrap()\n got: %s\nwant: %s", got, want)
	}
}
