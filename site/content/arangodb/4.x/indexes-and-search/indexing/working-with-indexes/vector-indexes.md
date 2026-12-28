---
title: Vector indexes
menuTitle: Vector Indexes
weight: 40
description: >-
  You can index vector embeddings to allow queries to quickly find semantically
  similar documents
keywords:
  - embeddings
  - semantic search
  - nearest neighbor
  - kNN
  - ANN
  - FAISS
---
<small>Introduced in: v3.12.4</small>

Vector indexes let you index vector embeddings stored in documents. Such
vectors are arrays of numbers that represent the meaning and relationships of
data numerically and can be generated with machine learning models.
You can then quickly find a given number of semantically similar documents by
searching for close neighbors in a high-dimensional vector space.

The vector index implementation uses the [Faiss library](https://github.com/facebookresearch/faiss/).

## How to use vector indexes

1. Calculate vector embeddings using [Arango's GraphML](../../../../../contextual-data-platform/graphml/_index.md)
   capabilities (available in the Arango Contextual Data Platform) or using external tools.
   Store each vector as an attribute in the respective document.
2. Create a vector index over this attribute. You need to choose which
   similarity metric you want to use later for querying. See
   [Vector index properties](#vector-index-properties) for all available
   configuration options.
3. Run AQL queries that use [Vector similarity functions](../../../aql/functions/vector.md)
   to retrieve a given number of similar documents relative to a vector embedding
   you provide.

Up to ArangoDB v3.12.8, a vector index expects the data to already exist in the specified attribute.
This means **you cannot create a vector index for a collection upfront**, unlike
with all other index types. The documents need to already have vector embeddings
stored in an attribute that you then create the index over and train on.

From ArangoDB v3.12.9 onward, you can create a vector index first and the
training is automatically triggered once there is sufficient data. It is still
recommended to load the data first and then create the vector index to ensure
the training uses all of the desired data.

Vector indexes are trained on your data and this cannot be done incrementally
without affecting the quality of the computation.

While it is possible to add more documents with vector embeddings over time,
they can only be assigned to existing clusters in the high-dimensional vector
space as determined by the original vector index training. This can be suboptimal
as the new data points might warrant a different clustering with different
centroids and the quality of vector search thus degrades.

## Vector index properties

- **name** (_optional_): A user-defined name for the index for easier
  identification. If not specified, a name is automatically generated.
- **type**: The index type. Needs to be `"vector"`.
- **fields** (array of strings): A list with a single attribute path to specify
  where the vector embedding is stored in each document.

  If you want to index another vector embedding attribute, you need to create a
  separate vector index.

  Up to ArangoDB v3.12.8, the vector data needs to be populated before creating
  the index. From v3.12.9 onward, you can create the vector index first and then
  populate the collection with vector data. However, it is still recommended to
  load the data first and then create the index to ensure that all documents
  participate in the training process as the training is only executed once.
  The training is triggered automatically if the vector index hasn't been
  trained yet and the number of documents to index exceeds a threshold. The
  threshold is the `nLists` value if you set a fixed number of centroids,
  and the `minNLists` value if you use the scaling mode of `nLists`
  (from v3.12.10 onward). If `sparse` is set to `true`, documents without the
  vector embedding field are not counted toward this threshold.
  Check the `trainingState` to see if the index is
  `"ready"` and `errorMessage` for the reason if it's not.
- **sparse** (boolean): Whether to create a sparse index that excludes documents
  with the attribute for indexing missing or set to `null`. This attribute is
  defined by `fields`. Default: `false`.
- **parallelism** (number):
  The number of threads to use for indexing. Default: `2`.
- **inBackground** (boolean):
  Set this option to `true` to keep the collection/shards available for
  write operations by not using an exclusive write lock for the duration
  of the index creation. Default: `false`.

  If the option is disabled, the call returns only after the index training has
  finished (but timeouts may occur).

  - Up to v3.12.9, the call returns an error if the training fails, for example,
    because there is not enough training data. The index is created nevertheless
    but stays `"unusable"`.
  - From v3.12.10 onward, the call succeeds and the reported `trainingState` is
    `"unusable"`, with the reason for the failed training in the `errorMessage`
    attribute.
- **storedValues** (array of strings, introduced in v3.12.7):
  Store additional attributes in the index.

  The maximum number of attributes that you can use in `storedValues` is 32.
  
  - Up to v3.12.9, these are not for covering projections with the index but for
    adding attributes that you filter on. This lets you make the lookup in the
    vector index more efficient because it avoids materializing documents twice,
    once for the filtering and once for the matches.
  - From v3.12.10 onward, these are also used to cover projections. This lets
    you return the attributes directly from the index without materialization.
- **params**: The parameters as used by the Faiss library.
  - **metric** (string): The measure for calculating the vector similarity:
    - `"cosine"`: Angular similarity. Vectors are automatically
      normalized before insertion and search.
    - `"innerProduct"` (introduced in v3.12.6):
      Similarity in terms of angle and magnitude.
      Vectors are not normalized, making it faster than `cosine`.
    - `"l2":` Euclidean distance.
  - **dimension** (number): The vector dimension. The attribute to index needs to
    have this many elements in the array that stores the vector embedding.
  - **nLists** (number\|object): The number of Voronoi cells to partition the
    vector space into, respectively the number of centroids in the index. What
    value to choose depends on the data distribution and chosen metric.
    According to [The Faiss library paper](https://arxiv.org/abs/2401.08281),
    it should scale sublinearly with the document count.
    A bigger value produces more correct results but increases the training time
    and thus how long it takes to build the index. It cannot be bigger than the
    number of documents.

    Up to v3.12.9, you need to set this option to a number. From v3.12.10 onward,
    the option is optional and you can either set a fixed number of centroids or
    let ArangoDB compute the number from the document count:

    - **Fixed mode** (number): Use exactly this number of centroids, for example
      `100`. You can use `c * sqrt(N)` where `c` is a constant factor
      and `N` is the number of documents in the collection, respectively the
      number of documents in the shard for cluster deployments.

      Suggested values for `c`:
      - Between 15 and 20 for larger datasets (according to the Faiss paper)
      - Between 4 and 8 (used in practice by autofaiss)
    - **Scaling mode** (object, introduced in v3.12.10): Compute the number of
      centroids from the number of documents at training time. In cluster
      deployments, the computation is done per shard using the document count of
      the respective shard. This is especially useful if the data distribution
      across shards is unequal. The attributes of the object are the following:
      - **strategy** (string): How to compute the number of centroids if no tier
        applies. The only available value is `"autoSqrt"`, which computes
        `max(minNLists, multiplier * sqrt(N))` where `N` is the number of
        documents of the shard.
      - **multiplier** (number): The factor to use in the `autoSqrt` strategy.
        It must be `1` or greater.
      - **minNLists** (number): The lower bound for the number of centroids
        computed by the `autoSqrt` strategy. It must be `1` or greater.
        It is also the number of documents required to trigger the training.
      - **tiers** (array of objects, _optional_): Fixed numbers of centroids for
        large document counts. The tier with the highest `threshold` that is less
        than or equal to the number of documents wins and its `fixedValue` is
        used instead of computing a value with the `strategy`.
        Each tier has the following attributes:
        - **threshold** (number): The minimum number of documents for the tier to
          apply. It must be `1` or greater.
        - **fixedValue** (number): The number of centroids to use.
          It must be `1` or greater.

      If you specify `nLists` as an object, you need to set `strategy`,
      `multiplier`, and `minNLists`. Only `tiers` is optional.

    {{< tip >}}
    The recommendation for ArangoDB is to use the scaling mode. The default
    settings scale `nLists` sublinearly with the document count, and the tiers
    bound it for high document counts so that it doesn't become impractically high.
    {{< /tip >}}

    If you don't specify `nLists` at all, the following scaling specification is
    used (the values are taken from the
    [autofaiss](https://github.com/criteo/autofaiss) library):

    ```json
    {
      "nLists": {
        "strategy": "autoSqrt",
        "multiplier": 4,
        "minNLists": 2,
        "tiers": [
          { "threshold": 1000000,   "fixedValue": 16384 },
          { "threshold": 10000000,  "fixedValue": 65536 },
          { "threshold": 300000000, "fixedValue": 131072 }
        ]
      }
    }
    ```

    It resolves to the following numbers of centroids for `N` documents:

    - `N` < 1,000,000: `max(2, 4 * sqrt(N))`
    - 1,000,000 ≤ `N` < 10,000,000: `16384`
    - 10,000,000 ≤ `N` < 300,000,000: `65536`
    - `N` ≥ 300,000,000: `131072`

    Note that the scaling mode cannot resolve a number of centroids for an empty
    collection respectively shard. The index stays `"unusable"` in this case.

    To find out what number of centroids an index has actually been trained
    with, see [Check the number of centroids of a trained index](#check-the-number-of-centroids-of-a-trained-index).
  - **defaultNProbe** (number, _optional_): How many neighboring centroids to
    consider for the search results by default. The larger the number, the slower
    the search but the better the search results. Default: `1`. You should
    generally use a higher value here or per query via the `nProbe` option of
    the vector similarity functions.
  - **trainingIterations** (number, _optional_): The number of iterations in the
    training process. Default: `25`. Smaller values lead to a faster index
    creation but may yield worse search results. 
  - **numberOfDocsPerCentroid** (number, _optional_, introduced in v3.12.10):
    How many vectors per centroid to include in the random sample used for
    training. It must be `1` or greater. Default: `100`.

    Up to v3.12.9, this is not configurable and a fixed value of `256` per
    centroid is used instead.

    The training does not use the full dataset but a sample bounded to
    `nLists` × `numberOfDocsPerCentroid` vectors. A larger value can improve the
    training quality but increases the memory and time required for training.
    See [Resource usage during index creation](#resource-usage-during-index-creation)
    for details.
  - **factory** (string, _optional_): You can specify an index factory string that is
    forwarded to the underlying Faiss library, allowing you to combine different
    advanced options. Examples:
    - `"IVF100_HNSW10,Flat"`
    - `"IVF100,SQ4"`
    - `"IVF10_HNSW5,Flat"`
    - `"IVF100_HNSW5,PQ256x16"`

    The base index must be an inverted file (IVF) to work with ArangoDB.
    If you don't specify an index factory, the value is equivalent to
    `IVF<nLists>,Flat`. For more information on how to create these custom
    indexes, see the [Faiss Wiki](https://github.com/facebookresearch/faiss/wiki/The-index-factory).

    The number of centroids that the factory string specifies needs to match the
    `nLists` value. From v3.12.10 onward, you can use a `{}` placeholder in place
    of the number to avoid this problem, like `"IVF{},SQ4"`. It is substituted
    with the number of centroids that `nLists` resolves to, per shard in cluster
    deployments:

    ```js
    db.coll.ensureIndex({
      name: "vector_l2",
      type: "vector",
      fields: ["embedding"],
      params: {
        metric: "l2",
        dimension: 544,
        factory: "IVF{}_HNSW32,SQ8"
      }
    });
    ```

    From v3.12.12 onward, the factory string is validated when you create the
    index. The index creation fails with the `ERROR_BAD_PARAMETER` (`10`) error
    if the string cannot be parsed by the Faiss library, doesn't describe an
    IVF index, isn't compatible with the `dimension`, or fixes a number of
    centroids that conflicts with `nLists`. In particular, a factory string
    with a fixed number of centroids requires you to set `nLists` to the same
    number. You cannot combine it with the scaling mode of `nLists`, not even if
    the scaling specification resolves to a matching number. As `nLists`
    defaults to a scaling specification, you need to set it explicitly in this
    case.

    Up to v3.12.11, such index definitions are accepted, but the training fails
    and the index stays `"unusable"`.

## Resource usage during index creation

Building a vector index temporarily increases the CPU and memory usage of the
server. Knowing what happens during the build lets you anticipate how much
additional load to expect.

The index is built in two phases:

1. **Training**

   The index first learns how to partition the vector space into `nLists` groups,
   each represented by a centroid. To do so, it takes a random sample of your
   vectors and runs an iterative clustering algorithm over that sample. The full
   dataset is not loaded into memory. Instead, the number of vectors pulled into
   memory for training is bounded per group and never exceeds the number of vectors
   that actually exist. From v3.12.10 onward, this bound is `numberOfDocsPerCentroid`
   vectors per group (`100` by default and configurable), so up to
   `nLists` × `numberOfDocsPerCentroid` vectors in total. Up to v3.12.9, a fixed
   value of `256` per group is used instead.

   How the sample is picked depends on the version:

   - Up to v3.12.9, the vectors that the storage engine encounters first are used
     until the sample is full, and the remaining documents are skipped. If the
     documents are stored in a non-random order, for example because they were
     imported sorted by a label, then the sample may not be representative of the
     data as a whole, degrading the quality of the clustering.
   - From v3.12.10 onward, the sample is drawn uniformly at random from all
     vectors using reservoir sampling. Every vector has the same chance of ending
     up in the sample, independent of where it is stored. This requires reading
     all documents once, but only the sampled vectors are kept in memory, so the
     memory bound is unchanged.

   The sample is held in memory as plain 32-bit floating-point numbers, so you can
   estimate its peak memory as:

   ```
   nLists × numberOfDocsPerCentroid × dimension × 4 bytes
   ```

   For example, with `nLists` set to `1000`, the default `numberOfDocsPerCentroid`
   of `100`, and a `dimension` of `768`, the sample occupies about 290 MB. Up to
   v3.12.9, the same `nLists` and `dimension` uses `256` per group and occupies
   about 750 MB. The clustering computation needs some more memory on top of that.
   Training is CPU-bound, and a larger `nLists`, `numberOfDocsPerCentroid`, or
   `dimension` makes it take longer.

   Because the sample size does not depend on how many documents you have, the
   memory needed for training stays roughly the same whether the collection holds
   a hundred thousand or a hundred million vectors (as long as there are at least
   `nLists` × `numberOfDocsPerCentroid` of them).

   If you use the scaling mode of `nLists` (from v3.12.10 onward), then the
   number of groups is not known upfront. The estimates above apply to the
   number of centroids that `nLists` resolves to at training time. Keep the
   tiers in mind when sizing your deployment, as they define the upper bounds
   for how large the sample can get.

2. **Indexing**

   Once the centroids are known, every vector is read, assigned to its nearest
   centroid, and encoded into the index. This phase makes a full pass over all
   documents, and its cost thus grows with the number of vectors. It is
   mostly CPU-bound and also determines the final on-disk size of the index.

In short, the number of groups (`nLists`) and the vector `dimension` drive the
clustering cost, while the number of documents drives the indexing cost as well
as, from v3.12.10 onward, the cost of collecting the training sample. The index
size grows with the number of documents and the vector `dimension`, and also
depends on the encoding (the `factory` option). In cluster deployments, these
counts apply per shard, as each shard trains and builds its own index.

## Check the number of centroids of a trained index

<small>Introduced in: v3.12.10</small>

Vector indexes report the number of centroids they have actually been trained
with as `resolvedNLists`. If you set a fixed `nLists` value, it matches this
value. If you use the scaling mode of `nLists`, it is the value that has been
computed from the document count at training time.

The value is reported per shard. To retrieve it, list the indexes of the
collection with the hidden indexes included. Example using _arangosh_:

```js
db.coll.indexes(false, true);
```

The first argument is `withStats`, which only controls whether the index figures
are included and can be left disabled. In the HTTP API, this corresponds to
[`GET /_api/index`](../../../develop/http-api/indexes/_index.md#list-all-indexes-of-a-collection)
with the `withHidden` query parameter set to `true`.

Every vector index of the result has a `shards` attribute with the per-shard
`trainingState`, `error`, and `resolvedNLists`. The keys are the shard names.
Note how the two shards below resolve to a different number of centroids
because they hold a different number of documents:

```json
{
  "id": "coll/68",
  "name": "vector_l2",
  "type": "vector",
  "trainingState": "ready",
  "shards": {
    "s10042": {
      "trainingState": "ready",
      "error": "",
      "resolvedNLists": 400
    },
    "s10043": {
      "trainingState": "ready",
      "error": "",
      "resolvedNLists": 388
    }
  }
}
```

In single server deployments, the collection name is used as the key instead,
mirroring the cluster format.

The top-level `trainingState` is the least-progressed state across all shards,
with `"unusable"` being the lowest and `"ready"` the highest.

## Analyze vector search performance

A search in a vector index consists of two steps:

1. **Coarse search**: The query vector is compared against the centroids of the
   index to select the `nProbe` closest lists (Voronoi cells). With the default
   `factory`, the query vector is compared against every centroid, so the cost
   of this step grows with `nLists`.
2. **List scan**: The query vector is compared against every indexed vector in
   the selected lists. The closest vectors found so far are kept in a heap that
   holds as many vectors as the `LIMIT` of the query (top-k). The cost of this
   step grows with the number of vectors in the selected lists, and thus with
   `nProbe` and the size of the lists.

AQL queries that use a vector index report statistics about both steps, so that
you can see where the time is spent and how much of the index is searched.
You can tune the index and the search based on this information.

### Retrieve the vector search statistics

If you profile a query in _arangosh_ with `db._profileQuery()` or with the
**Profile** button in the web interface, the output includes a
**Vector Search Statistics** section if the query uses a vector index:

```js
db._profileQuery(`
  FOR doc IN coll
    LET dist = APPROX_NEAR_L2(doc.vector, @q, { nProbe: 64 })
    SORT dist
    LIMIT 3
    RETURN doc._id
`, { q: [ /* ... */ ] });
```

```
...
Vector Search Statistics:
 Searches      Lists Scanned      Distances      Heap Updates      Coarse Time [s]      List Scan Time [s]
        1                 64           3715                17              0.00399                 0.00546
...
```

The same information is available for all queries, not only when profiling, as
part of the [query statistics](../../../aql/execution-and-performance/query-statistics.md)
in the `extra.stats` attribute of the query result:

| Profile column | Attribute | Description |
|:---------------|:----------|:------------|
| Searches | `vectorSearches` | The number of searches. Each query vector counts as one search, for example, once per iteration if the vector search is in a subquery or nested loop. In a cluster, each shard performs its own search, so the count is multiplied by the number of shards. |
| Lists Scanned | `vectorListsScanned` | The number of lists that were scanned across all searches. Empty lists are skipped and not counted. |
| Distances | `vectorDistancesComputed` | The number of distance calculations between the query vectors and indexed vectors, i.e. how many indexed vectors were looked at. |
| Heap Updates | `vectorHeapUpdates` | How many times an indexed vector was closer than the vectors found so far and entered the top-k heap. |
| Coarse Time [s] | `vectorCoarseSearchTime` | The time in seconds spent on the coarse search. |
| List Scan Time [s] | `vectorListScanTime` | The time in seconds spent on scanning the lists. |

The counts and times are summed up over all searches and, in cluster
deployments, over all shards. As shards are searched in parallel, the reported
times can be higher than the wall-clock execution time of the query.

### Interpret the vector search statistics

The statistics are most useful if you divide them by the number of searches and
compare the values for different settings, for example, by running the same
query with different `nProbe` values or against indexes with different
parameters. Keep in mind that the statistics show how much work is done, but not
how accurate the results are. To assess the quality of the results (recall),
compare them with the exact nearest neighbors, which you can determine by
sorting all documents by a distance function like
[`L2_DISTANCE()`](../../../aql/functions/numeric.md#l2_distance) or
[`COSINE_SIMILARITY()`](../../../aql/functions/numeric.md#cosine_similarity)
without using the vector index.

- **Fraction of the data that is searched**:
  `vectorDistancesComputed` divided by `vectorSearches` is the number of
  vectors compared per search. Compare it with the number of documents in the
  collection, respectively the number of documents per shard in a cluster.
  With evenly sized lists, the fraction is roughly `nProbe` divided by `nLists`.
  If it is close to 100%, the search is almost as expensive as comparing
  against all vectors without an index. If it is very small and the result
  quality is insufficient, increase `nProbe`.

- **Average size of the scanned lists**:
  `vectorDistancesComputed` divided by `vectorListsScanned` is the average
  number of vectors in the scanned lists. Compare it with the number of
  documents divided by the number of centroids
  (see [Check the number of centroids of a trained index](#check-the-number-of-centroids-of-a-trained-index)).
  If the scanned lists are much bigger than the average, the vectors are
  distributed unevenly across the lists, and queries hit the big ones. This can
  happen if many documents were added after the training, or if the training
  sample was not representative of the data. Consider recreating the index so
  that it is trained on the current data.

- **Fewer lists scanned than expected**:
  If `vectorListsScanned` is lower than `vectorSearches` multiplied by `nProbe`,
  then some of the selected lists are empty, or `nProbe` is higher than the
  number of centroids. Increasing `nProbe` further has little or no effect in
  the latter case.

- **Coarse search versus list scan time**:
  - If `vectorListScanTime` dominates, which is typical, the cost is driven by
    the number of compared vectors. You can lower `nProbe` at the expense of
    result quality, use more centroids (`nLists`) so that each list holds fewer
    vectors, or use a compressed encoding like `"IVF{},SQ8"` as the `factory`
    to speed up the distance calculations at the expense of precision.
  - If `vectorCoarseSearchTime` makes up a large share, the index likely has
    many centroids. Use a graph-based coarse search by setting the `factory` to
    something like `"IVF{}_HNSW32,Flat"` so that the query vector is not
    compared against every centroid, or use fewer centroids.

- **Heap updates**:
  `vectorHeapUpdates` divided by `vectorSearches` indicates how often a closer
  vector was found during a search. It is at least as high as the `LIMIT` if
  enough vectors are scanned, because the heap is filled first. If you increase
  `nProbe` and the heap updates barely increase, the additional lists contain
  hardly any closer vectors. The results are then unlikely to improve further,
  and you can keep the lower `nProbe` value. If the heap updates keep
  increasing noticeably, a higher `nProbe` value still finds closer vectors and
  improves the result quality.

## Interfaces

### Create a vector index

{{< tabs "interfaces" >}}

{{< tab "Web interface" >}}
1. In the **Collections** section, click the name or row of the desired collection.
2. Go to the **Indexes** tab.
3. Click **Add index**.
4. Select **Vector** as the **Type**.
5. Enter the name of the attribute that holds the vector embeddings into **Field**.
6. Optionally give the index a user-defined **Name**.
7. Optionally define **Extra stored values** you want to filter on or use to cover projections.
8. Set the parameters for the vector index. See [Vector index properties](#vector-index-properties)
   under `params`. Optionally adjust the index options such as **Sparse**.
9. Click **Create**.
{{< /tab >}}

{{< tab "arangosh" >}}
```js
db.coll.ensureIndex({
  name: "vector_l2",
  type: "vector",
  fields: ["embedding"],
  params: { 
    metric: "l2",
    dimension: 544,
    nLists: 100,
    defaultNProbe: 1,
    trainingIterations: 25
  },
  inBackground: false,
  parallelism: 1,
  sparse: false,
  storedValues: ["attr1", "attr2"]
});
```

Also see [`collection.ensureIndex()`](_index.md#creating-an-index)
in the _JavaScript API_.
{{< /tab >}}

{{< tab "cURL" >}}
```sh
curl -d '{"name":"vector_l2","type":"vector","fields":["embedding"],"params":{"metric":"l2","dimension":544,"nLists":100,"defaultNProbe":1,"trainingIterations":25},"inBackground":false,"parallelism":1,"sparse":false,"storedValues":["attr1","attr2"]}' http://localhost:8529/_db/mydb/_api/index?collection=coll
```

See the [`POST /_db/{database-name}/_api/index`](../../../develop/http-api/indexes/vector.md#create-a-vector-index)
endpoint in the _HTTP API_ for details.
{{< /tab >}}

{{< tab "JavaScript" >}}
```js
const info = await coll.ensureIndex({
  name: "vector_l2",
  type: "vector",
  fields: ["embedding"],
  params: {
    metric: "l2",
    dimension: 544,
    nLists: 100,
    defaultNProbe: 1,
    trainingIterations: 25
  },
  inBackground: false,
  parallelism: 1,
  sparse: false,
  storedValues: ["attr1", "attr2"]
});
```

See [`DocumentCollection.ensureIndex()`](https://arangodb.github.io/arangojs/latest/interfaces/collections.DocumentCollection.html#ensureIndex)
in the _arangojs_ documentation for details.
{{< /tab >}}

{{< tab "Go" >}}
The Go driver supports vector indexes from v2.2.0 onward.

```go
import (
  "github.com/arangodb/go-driver/v2/arangodb"
  "github.com/arangodb/go-driver/v2/utils"
  "fmt"
)

// ...

fields := []string{ "embedding" }

params := arangodb.VectorParams{
  DefaultNProbe: utils.NewType(1),
  Dimension: utils.NewType(544),
  Metric: utils.NewType(arangodb.VectorMetricL2),
  NLists: utils.NewType(100),
  TrainingIterations: utils.NewType(25),
}

options := arangodb.CreateVectorIndexOptions{
  InBackground: utils.NewType(false),
  Name: utils.NewType("vector_l2"),
  Parallelism: utils.NewType(1),
  Sparse: utils.NewType(false),
  StoredValues: []string{ "attr1", "attr2" },
}

idx, newlyCreated, err := coll.EnsureVectorIndex(ctx, fields, &params, &options)
if err != nil {
  fmt.Println(err)
} else {
  fmt.Printf("Index %s, new: %v\n", idx.ID, newlyCreated)
}
```

See [`CollectionIndexes.EnsureVectorIndex()`](https://pkg.go.dev/github.com/arangodb/go-driver/v2/arangodb#CollectionIndexes)
in the _go-driver_ v2 documentation for details.
{{< /tab >}}

{{< tab "Java" >}}
The Java driver supports vector indexes from v7.24.0 onward.

```java
Collection<String> fields = Collections.singletonList("embedding");

VectorIndexParams params = new VectorIndexParams()
        .metric(VectorIndexParams.Metric.L2)
        .dimension(544)
        .nLists(100)
        .defaultNProbe(1)
        .trainingIterations(25);

IndexEntity idx = coll.ensureVectorIndex(fields, new VectorIndexOptions()
        .name("vector_l2")
        .params(params)
        .inBackground(false)
        .parallelism(1)
        .sparse(false)
        .storedValues("attr1", "attr2")
);
```

See [`ArangoCollection.ensureVectorIndex()`](https://www.javadoc.io/doc/com.arangodb/arangodb-java-driver/latest/com/arangodb/ArangoCollection.html#ensureVectorIndex%28java.lang.Iterable,com.arangodb.model.VectorIndexOptions%29)
in the _arangodb-java-driver_ documentation for details.
{{< /tab >}}

{{< tab "Python" >}}
```py
info = coll.add_index({
  "name": "vector_l2",
  "type": "vector",
  "fields": ["embedding"],
  "params": {
    "metric": "l2",
    "dimension": 544,
    "nLists": 100,
    "defaultNProbe": 1,
    "trainingIterations": 25
  },
  "inBackground": False,
  "parallelism": 1,
  "sparse": False,
  "storedValues": ["attr1", "attr2"]
})
```

See [`StandardCollection.add_index()`](https://docs.python-arango.com/en/main/specs.html#arango.collection.StandardCollection.add_index)
in the _python-arango_ documentation for details.
{{< /tab >}}

{{< /tabs >}}
