---
title: AutoGraph Design Guide
menuTitle: Design Guide
weight: 65
description: >-
  How AutoGraph handles your data in ArangoDB, collection by collection, and
  how to choose the categories that drive it
---
{{< tag "Agentic AI Suite" >}}

This page explains what AutoGraph saves in your database when it builds a
knowledge graph from your files, and how to group your files to get the graph
you want.

AutoGraph reads your files and saves the results in ArangoDB: one entry per
file, the text cut into short passages, and the people, products, places, and
other things that the files mention. It links these entries in two graphs:

- The **Corpus Graph** shows which files are similar to each other.
- The **Knowledge Graph** holds the content that answers questions.

You can open both graphs in the ArangoDB web interface. The tables on this page
describe what each part contains.

The main decision you make is how to sort your files into categories. AutoGraph
only compares files within the same category. Put files in one category if they
cover the same subject, such as the documentation of one product. Put unrelated
subjects, such as legal contracts and engineering specifications, in separate
categories. See [Designing categories](#designing-categories).

## ArangoDB terms used in this guide

| Term | What it means | Where AutoGraph uses it |
|------|---------------|-------------------------|
| Document collection | A set of JSON documents. In a graph, its documents are the nodes. | `modules`, `sources`, `domains`, `rags`, `Documents`, `Chunks`, `Entities`, `Communities` |
| Edge collection | A set of documents with `_from` and `_to` attributes that connect two nodes. | `similarities`, `corpus_relations`, `Relations` |
| `_key` and `_id` | `_key` identifies a document within its collection. `_id` is `<collection>/<_key>` and identifies it within the database. Edges reference nodes by `_id`. | AutoGraph builds most keys from your category label, so you can read where a document came from by looking at its key. |
| Named graph | A set of edge definitions, each saying which collections an edge collection connects. | `{project}_CorpusGraph` and `{project}_kg` |
| SmartGraph | A named graph that is sharded by the value of one node attribute, so nodes with the same value are stored together. | `{project}_kg`, sharded by `partition_id` |

The examples in this guide use the inventory records of a hospital: the
project `hospital` with the categories `medications` and `devices`, see
[Example: a medical inventory with two categories](#example-a-medical-inventory-with-two-categories).
They use the category `medications` unless they say otherwise.

Every collection and graph name starts with your project name. In the project
`hospital`, the `sources` collection is
`hospital_sources`. The collection names in this guide leave out that
prefix.

## The three layers

AutoGraph writes your data in three layers. Each layer is built from the one
before it.

| Layer | What it stores | Collections | Written by | Named graph |
|-------|----------------|-------------|------------|-------------|
| 1. Categories | One node per category | `modules` | Corpus build | `{project}_CorpusGraph` |
| 2. Corpus Graph | One node per file, similarity edges between files, and topic clusters | `sources`, `similarities`, `domains`, `corpus_relations`, `rags` | Corpus build, then the RAG Strategizer for `rags` | `{project}_CorpusGraph` |
| 3. Knowledge Graph | Text chunks, extracted entities, and communities, per partition | `Documents`, `Chunks`, `Entities`, `Communities`, `Relations` | The Importer, a worker service that AutoGraph starts during orchestration | `{project}_kg` |

The Corpus Graph is a map of your files. It shows which files are similar and
which topic each file belongs to. The Knowledge Graph stores the content that
retrieval uses. There is no edge between the two graphs. They are joined by a
shared value, the partition ID, as described in
[How the partition ID shards the Knowledge Graph](#how-the-partition-id-shards-the-knowledge-graph).

### Layer 1: Categories

A category is the label you file a document under. In the
[File Manager](../file-manager/api.md#scopes), it is the second level of the
file's scope, `[project, category]`.

The corpus build writes one document per category to the `modules` document
collection. Its `_key` is `module_<stored label>`, where the stored label is the
project and category joined with an underscore. For the category
`medications` in the project `hospital`:

```json
{
  "_key": "module_hospital_medications",
  "name": "hospital_medications",
  "clusters": ["hospital_domains/cluster_hospital_medications_0"],
  "top_k": 7
}
```

AutoGraph stores an underscore inside a project or category name as `=u`. The
category `tech_articles` in the project `enterprise-docs-api` has the stored
label `enterprise-docs-api_tech=uarticles`, and its category document is
`module_enterprise-docs-api_tech=uarticles`. Hyphens are kept as they are. Use
names without underscores if you want keys that are easy to read and to query.

Files you upload without a category, with only the project in their scope, are
built as the `default` category (`categories: ["default"]`). `default` does not
appear in any key: the stored label is the project name alone. In a project
called `wiki`, the category document is `module_wiki`, and the clusters are
`cluster_wiki_0`, `cluster_wiki_1`, and so on.

The `default` category covers every file of the project, including the files of
named categories. Do not mix unlabeled files and named categories in one
project. If a named category has data in the Knowledge Graph, building `default`
with `incremental: false` fails. Before that point, the build is accepted, but it
deletes the corpus data and the strategies of the named categories, including any
entity types you edited, and then rebuilds only the corpus data.

A category is the unit of isolation:

- Similarity edges never connect files of two different categories.
- Clustering runs inside each category on its own.
- You can build, rebuild, or delete one category without touching the others.

{{< info >}}
**`module` is the internal name for a category.** The collection is called
`modules`, and documents in other collections store their category in a
`module` field. That field always contains the stored label (for example
`hospital_medications`), never the bare category name you send in
requests.
{{< /info >}}

### Layer 2: Corpus Graph

The corpus build reads every file of a category and creates an embedding for
it. An embedding is a vector, a list of numbers that places the meaning of a
text as a direction in a space with many dimensions. Texts about similar things
point in similar directions, so AutoGraph finds similar files by comparing the
directions of their embeddings. The corpus build then writes the following:

| Collection | Type | One document per | `_key` | What it connects |
|------------|------|------------------|--------|------------------|
| `sources` | Document | File | `doc_<hash>`, a hash of the stored label and the file name | |
| `similarities` | Edge | Pair of similar files | Generated | `sources` to `sources`, with `label: "SIMILAR_TO"` and a `similarity_score` |
| `domains` | Document | Topic cluster, found by the Leiden community detection algorithm | `cluster_<stored label>_<n>` | |
| `corpus_relations` | Edge | Membership link | Generated | `modules` to `domains` (`label: "HAS_CLUSTER"`), `sources` to `domains` (`label: "IN_DOMAIN"`), and `domains` to `rags` (`label: "INGESTED_AS"`) |
| `rags` | Document | Cluster, after you run the RAG Strategizer | `rag_<partition ID>` | |

Read the edges the same way as any ArangoDB edge. An edge in
`corpus_relations` with
`_from: "hospital_modules/module_hospital_medications"`,
`_to: "hospital_domains/cluster_hospital_medications_0"`,
and `label: "HAS_CLUSTER"` says that the category `medications` has
cluster 0.

Some details follow from how the keys are built:

- The `sources` key depends only on the category and the file name, not on the
  content. If you upload a file with the same name to the same category again,
  it replaces the existing document instead of adding a second one. The same
  file in two categories becomes two documents.
- Cluster keys include the stored label, so cluster 0 of one category never
  collides with cluster 0 of another.
- The `rags` collection does not exist until you run the RAG Strategizer. Each
  `rags` document stores the strategy for one cluster (`strategy_type`,
  `VectorRAG` or `FullGraphRAG`), the cluster's
  [entity schema](#per-cluster-entity-schema-entity_types), and the
  `rag_partition_id`
  that the Knowledge Graph uses. FullGraphRAG documents also store the import
  settings, such as chunk sizes.

The named graph `{project}_CorpusGraph` has two edge definitions,
`similarities` and `corpus_relations`. Open it in the
[Graph Visualizer](../graph-visualizer.md) to see your files grouped around
their clusters.

### Layer 3: Knowledge Graph

When you build the Knowledge Graph, AutoGraph creates one Importer job per
`rags` document. The jobs do not all start at once: they run on a pool of
Importer workers, and the
[`replicas`](reference/orchestration.md#build-the-knowledge-graph) setting decides
how many run in parallel (1 by default). Each job reads the files of one
cluster and writes:

| Collection | Type | Stores | VectorRAG | FullGraphRAG |
|------------|------|--------|-----------|--------------|
| `Documents` | Document | The full text of each file | yes | yes |
| `Chunks` | Document | Passages of a file, the unit that retrieval returns. Their length is set in tokens. The default is up to 1200 tokens per chunk with 100 tokens of overlap for FullGraphRAG, and up to 1024 tokens with 128 tokens of overlap for VectorRAG. Only the `rags` documents of FullGraphRAG clusters have the fields `chunk_token_size` and `chunk_overlap_token_size`. For VectorRAG, the Importer uses its own defaults. VectorRAG always embeds them; for FullGraphRAG, chunk embeddings are a setting. | yes | yes |
| `Entities` | Document | Entities extracted from the chunks, with an LLM-written description | no | yes |
| `Communities` | Document | Groups of related entities, with an LLM-written summary | no | yes |
| `Relations` | Edge | All links between the above, with the relationship in a `type` field (`PART_OF`, `MENTIONED_IN`, `RELATED_TO`, `IN_COMMUNITY`, `SUB_COMMUNITY_OF`) | yes | yes |

The Importer creates all five collections with the graph, so `Entities` and
`Communities` exist even if every partition uses VectorRAG. They stay empty in
that case. If you enable image extraction, a sixth collection,
`SemanticUnits`, is added.

All clusters of all categories write to the same collections. Every document in
them has a `partition_id` field that says which cluster it came from. Each cluster
normally becomes one partition. The partition ID is derived from the cluster key,
with a suffix for its strategy. It is also the SmartGraph attribute of the
Knowledge Graph, as the next section explains.

A cluster can end up with two partitions. If you run the RAG Strategizer again
and it picks the other strategy for a cluster, the old strategy stays in `rags`
next to the new one. Both can then end up in the Knowledge Graph, one as a
partition with the suffix `_a` and one with `_b`, so the files of the cluster are
in it twice. See
[Start the RAG Strategizer](reference/rag-strategizer.md#start-the-rag-strategizer)
for how to avoid this.

## How the partition ID shards the Knowledge Graph

The partition ID connects the two graphs. The RAG Strategizer creates it from
the cluster key: it drops the `cluster_` prefix and adds a suffix for the
strategy, `_a` for FullGraphRAG and `_b` for VectorRAG. Cluster
`cluster_hospital_medications_0` with the FullGraphRAG strategy becomes
partition `hospital_medications_0_a`.

The partition ID is stored in two places:

- In `rags.rag_partition_id`, on the strategy document of the cluster.
- In the `partition_id` field of every document the Importer writes for that
  cluster.

There is no edge from `rags` to `Documents`. To go from one to the other, match
the two fields in a query:

```aql
FOR r IN hospital_rags
  FILTER r.rag_partition_id == "hospital_medications_0_a"
  FOR c IN hospital_Chunks
    FILTER c.partition_id == r.rag_partition_id
    RETURN { strategy: r.strategy_type, chunk: c._key, tokens: c.tokens }
```

### The Knowledge Graph is a SmartGraph

AutoGraph creates `{project}_kg` as a
[SmartGraph](../../arangodb/3.12/graphs/smartgraphs/_index.md) with
`partition_id` as its SmartGraph attribute. A SmartGraph shards its data by the
value of that attribute instead of distributing documents at random, so all
nodes of one partition are stored on the same DB-Server. A query that stays
inside one partition then does not need network hops between servers. See
[Smart data distribution](../../arangodb/3.12/graphs/smartgraphs/_index.md#smart-data-distribution).

You can see this in the keys. In a SmartGraph, the `_key` of every node starts
with its SmartGraph attribute value and a colon. The Importer builds the rest of
the key from a hash and the import number. The chunk of `heparin.txt` in
partition `hospital_medications_0_a`, written by import 1, has the key
`hospital_medications_0_a:18388823205488432179_1`.

Current limits:

- The sharding only applies in an ArangoDB cluster. On a single server, the
  graph has the SmartGraph properties but behaves like a General Graph. See
  [Testing graphs on a single server](../../arangodb/3.12/graphs/smartgraphs/testing-graphs-on-single-server.md).
- AutoGraph creates the graph with a shard count of 1, because ArangoDB trains a
  vector index per shard. All partitions of a project therefore share one shard
  per collection for now. See
  [Graphs and sharding](importer/limits.md#graphs-and-sharding).
- If `{project}_kg` already exists and is not a SmartGraph, AutoGraph keeps
  writing to it without SmartGraph sharding and logs a warning.

## How categories become a partitioned knowledge graph

The same category label shows up, in its stored form, in the keys and fields of
every layer. Following one file of the category `medications` in the project
`hospital`:

| Step | Collection | What is written |
|------|------------|-----------------|
| You upload the file | File Manager | Scope `["hospital", "medications"]` |
| Corpus build | `modules` | `_key: "module_hospital_medications"` (once per category) |
| Corpus build | `sources` | `_key: "doc_<hash>"`, `module: "hospital_medications"` |
| Corpus build | `domains` | `_key: "cluster_hospital_medications_0"` |
| Corpus build | `corpus_relations` | `HAS_CLUSTER` edge from the module to the cluster, `IN_DOMAIN` edge from the file to the cluster |
| RAG Strategizer | `rags` | `_key: "rag_hospital_medications_0_a"`, `rag_partition_id: "hospital_medications_0_a"`, and an `INGESTED_AS` edge from the cluster |
| Knowledge Graph build | `Documents`, `Chunks`, `Relations` | `partition_id: "hospital_medications_0_a"` on every document, and keys that start with `hospital_medications_0_a:` |

Because each cluster becomes its own partition, you can rebuild or reprocess one
category without touching the data of the others.

## Example: a medical inventory with two categories

A hospital keeps one short record per item in its inventory: what the item is
for, which wards use it, and where the stock comes from. The records go into
the project `hospital`, in two categories of 18 files each:

| Category | Files |
|----------|-------|
| `medications` | Antibiotics, such as `amoxicillin.txt` and `vancomycin.txt`; blood thinners, such as `heparin.txt` and `warfarin.txt`; diabetes and hormone medicines, such as `insulin_glargine.txt` and `metformin.txt` |
| `devices` | Pumps, such as `infusion_pump.txt` and `syringe_pump.txt`; breathing equipment, such as `ventilator.txt` and `nebulizer.txt`; heart monitoring equipment, such as `defibrillator.txt` and `ecg_machine.txt` |

The record `heparin.txt`, for example, reads:

```
Heparin is an anticoagulant that stops blood clots from forming or growing. The
intensive care unit gives it as a continuous infusion through the Sentra 400
infusion pumps, and a blood test every six hours checks how long the blood takes
to clot. The main risk is bleeding. Stock: 5,000 units/mL vials from Northbridge
Medical Supply, pharmacy shelf C2, lot HEP-7813, expires August 2027.
```

Medications and devices are different kinds of records, so they are in separate
categories and never compared with each other. The hospital builds
`medications` first. Later it adds `devices` and sends only that category to
the corpus build, with `categories: ["devices"]`. This is the
[Add a category](#changing-data-later) case: the `medications` documents are not
touched.

After the corpus build of both categories, the database contains these
collections:

| Collection | Type | Documents |
|------------|------|-----------|
| `hospital_modules` | Document | 2, one per category |
| `hospital_sources` | Document | 36, one per file |
| `hospital_similarities` | Edge | One per pair of similar files, inside each category. 150 in the run shown here, 74 in `medications` and 76 in `devices`. |
| `hospital_domains` | Document | 2 |
| `hospital_corpus_relations` | Edge | 38: 2 `HAS_CLUSTER` and 36 `IN_DOMAIN` |
| `hospital_file_parser_corpus_builds` | Document | One per build |

Each category covers three topics, but the Leiden algorithm puts each category
into a single cluster: `cluster_hospital_medications_0` and
`cluster_hospital_devices_0`. For how the size of a category affects
clustering, see [Designing categories](#designing-categories). The number of
similarity edges can differ between builds of the same files.

Every `SIMILAR_TO` edge connects two files of the same category, because
similarity edges never cross categories. The heparin record mentions the
infusion pumps, but it is never linked to `infusion_pump.txt`. The
`file_parser_corpus_builds` collection records the progress of each build and is
not part of the graph. The named graph `hospital_CorpusGraph` connects the rest.
The corpus build also creates the ArangoSearch View
`hospital_sources_search_view` for the full-text part of the similarity search.

After the RAG Strategizer, run with `complexity: "very_high"`, `hospital_rags`
contains two strategy documents, one per cluster. Both clusters get
FullGraphRAG, each with its own entity schema of 12 types:

| Partition | Strategy | Some of its entity types |
|-----------|----------|--------------------------|
| `hospital_medications_0_a` | FullGraphRAG | `ANTIBIOTIC_MEDICATION`, `MEDICAL_CONDITION`, `HOSPITAL_DEPARTMENT`, `PHARMACY_STOCK_LOCATION`, `LOT` |
| `hospital_devices_0_a` | FullGraphRAG | `INFUSION_PUMP`, `VENTILATOR`, `DEFIBRILLATOR`, `CARE_UNIT`, `MEDICAL_SUPPLY_STOCK` |

The entity types are written by an LLM, so the exact names and their number
differ from run to run.

`hospital_corpus_relations` gains one `INGESTED_AS` edge per cluster. To
count the edges of each kind in your own project, group them by label:

```aql
FOR e IN hospital_corpus_relations
  COLLECT label = e.label WITH COUNT INTO n
  RETURN { label, n }
```

```json
[
  { "label": "HAS_CLUSTER", "n": 2 },
  { "label": "IN_DOMAIN", "n": 36 },
  { "label": "INGESTED_AS", "n": 2 }
]
```

After the Knowledge Graph build, five more collections exist. They form the
named graph `hospital_kg`:

| Collection | Type | Documents in the run shown here |
|------------|------|---------------------------------|
| `hospital_Documents` | Document | 36, one per file |
| `hospital_Chunks` | Document | 36, as every record fits into one chunk |
| `hospital_Entities` | Document | 529: 283 in `medications` and 246 in `devices` |
| `hospital_Communities` | Document | 63: 35 in `medications` and 28 in `devices` |
| `hospital_Relations` | Edge | 1,723: 680 `MENTIONED_IN`, 656 `IN_COMMUNITY`, 311 `RELATED_TO`, 40 `SUB_COMMUNITY_OF`, and 36 `PART_OF` |

The documents and chunks follow from your files. How many entities,
communities, and relations there are depends on what the LLM extracts. The
chunk of `infusion_pump.txt` looks like this:

```json
{
  "_id": "hospital_Chunks/hospital_devices_0_a:17098101164365460790_2",
  "_key": "hospital_devices_0_a:17098101164365460790_2",
  "chunk_order_index": 0,
  "content": "An infusion pump pushes fluids and medicines into a vein at a rate that the\nnurse programs, ...",
  "import_number": 2,
  "partition_id": "hospital_devices_0_a",
  "tokens": 103,
  "embedding": [ ... ]
}
```

The content is shortened here. `tokens` is the length of the chunk. The
`embedding` is the chunk's embedding, a list of 512 numbers. When you ask a
question, retrieval creates an embedding for the question and returns the chunks
whose embeddings are closest to it.

From the key and the `partition_id`, you can tell that this chunk comes from
cluster 0 of the category `devices`, that the RAG Strategizer first chose the
FullGraphRAG strategy for the cluster (`_a`), and that it was written by the
second import of the project. The suffix stays the same if you change the
strategy later, so read `strategy_type` in `rags` for the current strategy.

In `hospital_Relations`, the chunk has a `PART_OF` edge to its document and
a `MENTIONED_IN` edge from each of the 17 entities that it mentions, such as
`SENTRA 400`, `CORVANE MEDICAL`, and `INTENSIVE CARE UNIT`. The entities connect
to each other through `RELATED_TO` edges and to their communities through
`IN_COMMUNITY` edges.

Entities are never shared between partitions. `INTENSIVE CARE UNIT` appears in
both categories, so there are two entity documents for it,
`hospital_medications_0_a:9572311860391678708_1` and
`hospital_devices_0_a:9572311860391678708_2`. The keys share the same hash and
differ in the partition ID and the import number.

## Per-cluster entity schema (entity_types)

For each FullGraphRAG cluster, the RAG Strategizer samples documents and asks an
LLM for the entity types that best describe them, typically 8 to 12. It stores
the list in the `entity_types` field of the cluster's `rags` document. In the
[example](#example-a-medical-inventory-with-two-categories), the two clusters
got these lists, among others:

- `medications`: `ANTIBIOTIC_MEDICATION`, `MEDICAL_CONDITION`, `DOSAGE_FORM`, `PHARMACY_STOCK_LOCATION`
- `devices`: `INFUSION_PUMP`, `VENTILATOR`, `DEVICE_COMPONENT`, `MEDICAL_SUPPLY_STOCK`

The entity schema is a list of type names derived from your documents. It is not
an ontology in the formal sense: the types have no definitions, hierarchy, or
rules, and they differ between clusters, projects, and runs. Northbridge Medical
Supply appears in both categories, but each cluster has its own list, so the
entity `NORTHBRIDGE MEDICAL SUPPLY` has the type `vial_or_product_item` in the
`medications` partition and `medical_supply_stock` in the `devices` partition.
The `entity_type` field of an entity stores the type in lowercase.

The Importer passes the list to the LLM that extracts entities, so the entity
schema steers what the Knowledge Graph of the partition contains. It does not filter
out entities of other types: the Importer only does that when
`enable_strict_types` is on, and AutoGraph does not enable it. VectorRAG
clusters extract no entities, and their `entity_types` list is empty.

You can review and edit each cluster's entity schema before you build the Knowledge
Graph, either in the [web interface](web-interface.md#review-strategies) or with
[`PATCH /v1/rag-strategizer/strategy/{cluster_id}`](reference/rag-strategizer.md#update-a-cluster-strategy).

## Changing data later

Each kind of change rewrites a different part of the collections:

| Change | What it rewrites | How |
|--------|------------------|-----|
| Add a category | New `modules`, `sources`, `domains`, and `corpus_relations` documents for that category only | Build only the new category, with [Corpus Build](reference/corpus-build.md). Next, run the [RAG Strategizer](reference/rag-strategizer.md#start-the-rag-strategizer) with only the new category in `categories`, then [build the Knowledge Graph](reference/orchestration.md#build-the-knowledge-graph). Without `categories`, the strategizer also redoes the strategies of the other categories, and manual edits can be lost. |
| Add many files to a built category | The Corpus Graph documents of that category. New files are not added to the Knowledge Graph yet. Files that are no longer in the File Manager are removed from both graphs. | [Incremental build](reference/corpus-build.md#incremental-builds). Then [add the new files to the Knowledge Graph](reference/corpus-build.md#add-the-new-files-to-the-knowledge-graph): run the RAG Strategizer if the build created new clusters, and call `POST /v1/orchestrate` with the `file_ids` of the added files |
| Add, remove, or replace a few files | The affected documents in all three layers. Existing clusters and partitions stay in place at first, but after enough changes AutoGraph flags a FullGraphRAG partition as needing to be [reorganized](incremental-graph-updates/divergence-and-reorganization.md). | [Incremental Graph Updates](incremental-graph-updates/_index.md) |
| Rebuild one category from scratch | Everything the category wrote, in all three layers | [Delete the category](reference/project-operations.md#delete-a-category), then build, strategize, and build the Knowledge Graph again |

Once a category has data in the Knowledge Graph, you cannot rebuild it in place,
because the Importer only adds to a partition and cannot remove what a rebuild
makes outdated. A corpus build with `incremental: false` that lists such a
category is rejected with `REBUILD_NOT_ALLOWED`. Delete the category first.

Before the Knowledge Graph build, the same request is accepted. It deletes the
corpus data and the strategies of the category, including any entity types you
edited, and then rebuilds only the corpus data. Run the RAG Strategizer again
afterwards and repeat your edits.

An incremental build of a category whose files come from the File Manager also
removes files that are no longer in the File Manager, from the Knowledge Graph as
well as from the Corpus Graph.

## Which call does what

You run the steps of this guide through the AutoGraph API, or through the
[web interface](web-interface.md). You do not call the Importer yourself:
building the Knowledge Graph starts the Importer workers and gives them their
jobs.

| Task | Call |
|------|------|
| Upload files to a category | Upload them to the [File Manager](../file-manager/api.md#scopes) with the scope `[project, category]` |
| Build Layers 1 and 2 | [`POST /v1/corpus/builds`](reference/corpus-build.md#start-a-corpus-build) |
| Follow a corpus build | [`GET /v1/corpus/builds/{id}`](reference/corpus-build.md#monitor-a-corpus-build) |
| Choose a strategy and entity types per cluster | [`POST /v1/rag-strategizer/analyze`](reference/rag-strategizer.md#start-the-rag-strategizer) |
| Read the strategies | [`GET /v1/rag-strategizer/strategy`](reference/rag-strategizer.md#retrieve-rag-strategies) |
| Edit the entity types of a cluster | [`PATCH /v1/rag-strategizer/strategy/{cluster_id}`](reference/rag-strategizer.md#update-a-cluster-strategy) |
| Build Layer 3, the Knowledge Graph | [`POST /v1/orchestrate`](reference/orchestration.md#build-the-knowledge-graph) |
| Follow a Knowledge Graph build | [`GET /v1/orchestrate/{orchestration_id}`](reference/orchestration.md#monitor-a-knowledge-graph-build) |
| Follow any of these builds in one list | [`GET /v1/projects/{project}/operations`](reference/job-progress.md) |
| See the state of the project and its categories | [`GET /v1/projects/{project}/overview`](reference/project-operations.md#get-the-project-overview) |
| Add, remove, or replace individual files | [`POST /v1/graph/insert`, `/delete`, and `/update`](incremental-graph-updates/api-reference.md#add-documents) |
| Reorganize the communities of a FullGraphRAG partition after many changes | [`POST /v1/graph/recluster`](incremental-graph-updates/api-reference.md#reorganize-partitions) |
| Remove a category and everything it wrote | [`DELETE /v1/projects/{project}/categories/{category}`](reference/project-operations.md#delete-a-category) |
| Add embeddings to a field of an existing collection | [`POST /v1/embed-field-in-collection`](reference/embeddings.md) |

`POST /v1/orchestrate` accepts these options for the Importer:

- `categories` builds only the listed categories. You cannot choose single
  partitions of a category.
- `file_ids` imports only the listed files, into the partitions that contain
  them.
- `importer_env` passes extra settings to the Importer workers, such as model
  names or timeouts.

See [Build the knowledge graph](reference/orchestration.md#build-the-knowledge-graph)
for the details.

## Designing categories

You cannot merge categories later without deleting and rebuilding them. Put
documents in the same category if they should be compared and clustered with
each other, and in different categories if they should not.

Split files into separate categories when they belong to different knowledge
domains, for example legal contracts and engineering specifications.

Keep files in one category, or leave them unlabeled so they get the `default`
category, when:

- All documents cover one product or system.
- The corpus is small. Clustering has little to work with below a few hundred
  documents. A category with fewer than about 20 documents forms a single
  cluster, so the RAG Strategizer has little to tell apart. In the
  [example](#example-a-medical-inventory-with-two-categories), each category
  has 18 files and forms one cluster.
- You are prototyping and do not know the domain boundaries yet.

Leaving files unlabeled only works in a project without named categories. Their
keys use the project name alone, without `default`, for example
`cluster_wiki_0`. See [Layer 1](#layer-1-categories).

| Scenario | Suggested categories |
|----------|----------------------|
| Product with docs, legal, and support content | `docs`, `legal`, `support` |
| Multi-language knowledge base, without cross-language similarity | `en`, `de`, `fr` |
| Single internal wiki | `default` |
| Regulated industry with strict data separation | One category per business unit |
| Documentation for several products or versions | One category per product or version |
| Inventory records of different kinds, such as medications and devices | One category per kind, as in the [example](#example-a-medical-inventory-with-two-categories) |

Start with fewer categories and split later if answers mix unrelated domains.
Category labels end up in `_key` values and `module` fields across the
database, so choose names that do not change.

## Next steps

- [Architecture](architecture.md): the collections and graphs of each layer,
  field by field
- [AutoGraph API](reference/_index.md): set up a project and run the steps
  through the API
- [Incremental Graph Updates](incremental-graph-updates/_index.md): change
  individual files in a Knowledge Graph that is already built
- [Error Handling](reference/error-handling.md): what to do when a call fails
