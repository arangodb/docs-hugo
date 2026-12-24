package models

import (
	"fmt"
	"os"
	"strings"

	"gopkg.in/yaml.v3"
)

// Dataset is an entry of site/data/datasets.yaml. The title and link are only
// used by Hugo. Hugo also shows the code in the documentation.
type Dataset struct {
	Create string `yaml:"create"`
	Remove string `yaml:"remove"`
}

var Datasets = make(map[string]Dataset)

func LoadDatasets(datasetsFile string) error {
	data, err := os.ReadFile(datasetsFile)
	if err != nil {
		return err
	}

	if err := yaml.Unmarshal(data, &Datasets); err != nil {
		return err
	}
	for name, dataset := range Datasets {
		if dataset.Create == "" || dataset.Remove == "" {
			return fmt.Errorf("dataset %s needs both create and remove code", name)
		}
	}
	return nil
}

// Wrap returns the commands of an example with the code to create the dataset
// before and to remove it after them. The dataset is also removed upfront in case
// there are leftovers.
func (d Dataset) Wrap(commands string) string {
	remove := hiddenCode(d.Remove)
	return remove + "\n" + hiddenCode(d.Create) + "\n" + commands + "\n" + remove
}

// hiddenCode marks every line of the code as hidden (~), so that it doesn't show
// up in the output. It runs in a function because all examples share an arangosh
// session and the variables of the code would otherwise be global.
func hiddenCode(code string) string {
	lines := strings.Split("(function () {\n"+strings.TrimSpace(code)+"\n})();", "\n")
	return "~" + strings.Join(lines, "\n~")
}
