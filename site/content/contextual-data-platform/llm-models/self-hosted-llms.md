---
title: Build and query a Context Graph with self-hosted LLMs
menuTitle: 'Tutorial: Use self-hosted LLMs'
weight: 10
description: >-
  A hands-on tutorial that takes you from downloading two models to asking
  questions about your own documents, without an external LLM provider
---
{{< tag "Agentic AI Suite" >}}

The Arango Contextual Data Platform can work with large language models (LLMs)
that you host yourself, so that your documents are not sent to an external LLM
provider. In this tutorial, we set this up on a single machine: we run a chat
model and an embedding model with Ollama, use AutoGraph to turn three short
texts into a Context Graph, and ask questions about them with AutoRAG.

By the end, you will have:

- A chat model and an embedding model running on your machine.
- A Context Graph that these models built from your documents.
- Answers to your questions, based on that graph.

Ollama and the two models are only an example. You can connect any model server
with an OpenAI-compatible API, such as vLLM, and choose your own models. We use
Ollama because it is quick to set up on a single machine. The quality of the
graph and the answers depends on the models, so test the ones you choose with
your own documents.

The tutorial takes about 45 minutes. Much of that is waiting for downloads and
for services to start.

## Step 1: Prerequisites

- **A running data platform**. To set it up, follow the
  [Quickstart](../../get-started/contextual-data-platform/quickstart/_index.md).
  - Arango Contextual Data Platform version 4.1.0 or later
  - An Agentic AI Suite license
  - A local Kubernetes cluster on Docker Desktop that the data platform runs on,
    such as the Kind cluster that the Quickstart creates
- **Free resources on your machine**, in addition to what Docker uses:
  - About 5.5 GB of memory for the models
  - About 5 GB of disk space
- **Command-line tools**:
  - [Homebrew](https://brew.sh/) to install Ollama
  - [kubectl](https://kubernetes.io/docs/tasks/tools/#kubectl) to talk to the
    cluster
  - [jq](https://jqlang.org/) to make the responses easier to read (only if you
    use the HTTP API)

This tutorial was validated with version 4.4.0 of the data platform on a Mac
with Apple silicon and 24 GB of memory.

{{< info >}}
This setup is for learning. For what the data platform requires from a model
server and what Arango supports, see
[AI services with self-hosted models](_index.md#ai-services-with-self-hosted-models).
{{< /info >}}

## Step 2: Set up the models

[Ollama](https://ollama.com/) downloads models and serves them with an
OpenAI-compatible API, which is what the AI services need. Install it and start
it in the background:

```sh
brew install ollama
brew services start ollama
```

Download a chat model, which reads your documents and writes the answers:

```sh
ollama pull qwen2.5:7b
```

Download an embedding model, which finds the text passages that match a
question:

```sh
ollama pull nomic-embed-text
```

If Ollama reports that it could not connect to the server, it is still starting.
Wait a few seconds and run the command again.

By default, Ollama may let the chat model read only 4096 tokens at once. The AI
services send longer requests than that. Save the following as `Modelfile` to
raise the limit to 16384 tokens and to limit the length of an answer:

```
FROM qwen2.5:7b
PARAMETER num_ctx 16384
PARAMETER num_predict 2048
```

Create a chat model with these settings. This tutorial names it
`context-graph-chat`:

```sh
ollama create context-graph-chat -f Modelfile
```

## Step 3: Check the connection

The AI services run in the Kubernetes cluster and need an address that leads to
Ollama on your machine. With Docker Desktop, this address is
`host.docker.internal`. Other tools for local clusters, such as minikube, have
their own address for this purpose.

Send a request from inside the cluster to check that it reaches Ollama:

```sh
kubectl run ollama-check --namespace arango --image=curlimages/curl \
  --rm -i --quiet --restart=Never -- \
  -sS http://host.docker.internal:11434/v1/models
```

The output lists `context-graph-chat` and `nomic-embed-text`. Make sure that you
see both names before you continue, because the AI services use the same
address.

## Step 4: Sign in

If the port forwarding to the data platform is no longer running, start it again
in a second terminal window and leave it running:

```sh
kubectl port-forward --namespace arango service/deployment-ea 8529:8529
```

From here on, you can use the web interface or the HTTP API. Pick one of the
tabs and stay with it for the rest of the tutorial.

{{< tabs "interface" >}}

{{< tab "Web Interface" >}}
Open <https://localhost:8529/ui/> in your browser. It warns you about the
self-signed certificate of the local deployment, which is expected, so continue
past the warning.

Sign in as `root` with your password.
{{< /tab >}}

{{< tab "HTTP API" >}}
Request an access token. Replace `<your-password>` with the password of the
`root` user. The `-k` option accepts the self-signed certificate of the local
deployment:

```sh
curl -sSk https://localhost:8529/_open/auth \
  -d '{"username": "root", "password": "<your-password>"}' | jq
```

Copy the value of `jwt` from the response and store it in a variable. The
commands in the next steps read it:

```sh
TOKEN="<jwt>"
```

The token is valid for one hour. If a later command returns `Unauthorized`,
repeat this step.
{{< /tab >}}

{{< /tabs >}}

## Step 5: Create a project

A project keeps the documents and the graph of one topic together.

{{< tabs "interface" >}}

{{< tab "Web Interface" >}}
1. In the sidebar, click **AutoGraph Studio**.
2. Click **Create project**. If you already have projects, the button is called
   **+ New Project**.
3. Enter `self-hosted-models` as the **Project name** and click **Create**.

The setup wizard opens with the **Documents** step.
{{< /tab >}}

{{< tab "HTTP API" >}}
Create a project with the name `self-hosted-models`:

```sh
curl -sSk https://localhost:8529/_platform/acp/v1/project \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "project_name": "self-hosted-models",
    "project_type": "autograph",
    "project_db_name": "_system"
  }' | jq
```

Expected output:

```json
{
  "projectName": "self-hosted-models",
  "projectType": "autograph",
  "projectDbName": "_system",
  "projectFiles": []
}
```
{{< /tab >}}

{{< /tabs >}}

## Step 6: Upload the documents

Create a folder with three short texts about physicists. They are the same as in
the [Quickstart](../../get-started/contextual-data-platform/quickstart/_index.md),
so you can compare the results if you followed it with an OpenAI model:

```sh
mkdir physicists

echo "Albert Einstein developed the theory of relativity and received the Nobel Prize in Physics in 1921. He worked at the Institute for Advanced Study in Princeton and collaborated with many physicists including Niels Bohr on quantum mechanics debates." > physicists/einstein.txt

echo "Niels Bohr proposed the Bohr model of the atom and won the Nobel Prize in Physics in 1922. He founded the Institute of Theoretical Physics in Copenhagen and mentored Werner Heisenberg, who later developed the uncertainty principle." > physicists/bohr.txt

echo "Werner Heisenberg formulated quantum mechanics and the uncertainty principle. He received the Nobel Prize in Physics in 1932. During World War II he led Germany's nuclear energy project. He had studied under Niels Bohr in Copenhagen and later debated with Einstein about the foundations of quantum theory." > physicists/heisenberg.txt
```

{{< tabs "interface" >}}

{{< tab "Web Interface" >}}
1. Click **Upload folder** and select the `physicists` folder.
2. Keep `physicists` as the **Category name**. A category groups documents
   within a project.
3. Click **Upload 3 files**.
4. Click **Configure LLM**. The wizard uploads the files and continues to the
   **Configure** step.
{{< /tab >}}

{{< tab "HTTP API" >}}
Upload them to the project. The second `scope` is a category of your choice that
groups documents within a project, here `physicists`:

```sh
curl -sSk https://localhost:8529/_platform/filemanager/_db/_system/rag-input \
  -H "Authorization: Bearer $TOKEN" \
  -F "scope=self-hosted-models" -F "scope=physicists" \
  -F "name=einstein.txt" -F "file=@physicists/einstein.txt" | jq

curl -sSk https://localhost:8529/_platform/filemanager/_db/_system/rag-input \
  -H "Authorization: Bearer $TOKEN" \
  -F "scope=self-hosted-models" -F "scope=physicists" \
  -F "name=bohr.txt" -F "file=@physicists/bohr.txt" | jq

curl -sSk https://localhost:8529/_platform/filemanager/_db/_system/rag-input \
  -H "Authorization: Bearer $TOKEN" \
  -F "scope=self-hosted-models" -F "scope=physicists" \
  -F "name=heisenberg.txt" -F "file=@physicists/heisenberg.txt" | jq
```

Each response shows the `name` of the uploaded file.
{{< /tab >}}

{{< /tabs >}}

## Step 7: Connect your models

Tell AutoGraph which models to use and where to find them.

{{< tabs "interface" >}}

{{< tab "Web Interface" >}}
1. In the **Chat model** section, enter the following:
   - **Provider**: Select **Custom (OpenAI-compatible)**. It stands for any
     OpenAI-compatible server other than OpenAI itself.
   - **Model**: `context-graph-chat`
   - **API URL**: `http://host.docker.internal:11434/v1`
   - **API key**: Add a new secret with any name, for example `ollama-ui`, and
     `not-used` as the value. AutoGraph needs a key, but Ollama doesn't check
     it.
2. In the **Embeddings** section, enter `nomic-embed-text` as the
   **Embedding model**.
3. Leave the **Multimodal model** empty. It is only used for images.
4. Check your settings, then click **Start build**.

![The Configure step with the settings for the Ollama models](../../images/self-hosted-llms-configure.png)

The wizard starts the AutoGraph service. This takes several minutes. Wait until
you can click **Build Corpus Graph**.

To use a different server or other models, enter their URL, model names, and API
key instead. The server has to meet the
[endpoint requirements](_index.md#endpoint-requirements).

{{< info >}}
You can't set the dimension of the embeddings in the web interface. AutoGraph
requests the default of 512 dimensions, which `nomic-embed-text` supports. If
your embedding model needs a different dimension, use the HTTP API.
{{< /info >}}
{{< /tab >}}

{{< tab "HTTP API" >}}
Save the following as `models.json`. It tells the AI services which models to
use and where to find them:

```json
{
  "env": {
    "db_name": "_system",
    "genai_project_name": "self-hosted-models",
    "fps_recovery_username": "root",
    "chat_api_provider": "custom",
    "chat_api_url": "http://host.docker.internal:11434/v1",
    "chat_api_key": "not-used",
    "chat_model": "context-graph-chat",
    "embedding_api_provider": "custom",
    "embedding_api_url": "http://host.docker.internal:11434/v1",
    "embedding_api_key": "not-used",
    "embedding_model": "nomic-embed-text",
    "embedding_dim": "768"
  }
}
```

- The `custom` provider stands for any OpenAI-compatible server other than
  OpenAI itself.
- The API keys are placeholders. The AI services need a value, but Ollama
  doesn't check it.
- `embedding_dim` has to match the embedding model. `nomic-embed-text` produces
  vectors with 768 dimensions.

To use a different server or other models, change the URLs, the model names, the
API keys, and `embedding_dim` in this file. The server has to meet the
[endpoint requirements](_index.md#endpoint-requirements).

Start AutoGraph with these settings:

```sh
curl -sSk https://localhost:8529/_platform/acp/v1/autograph \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d @models.json | jq
```

The response contains a `serviceId` such as `arangodb-autograph-x1y2z`. Store
its last part, `x1y2z` in this example, in a variable:

```sh
AUTOGRAPH_ID="<id>"
```

Check whether AutoGraph is ready:

```sh
curl -sSk https://localhost:8529/autograph/$AUTOGRAPH_ID/v1/health \
  -H "Authorization: Bearer $TOKEN"
```

It takes several minutes to start. Repeat the command until the status is
`SERVING`.
{{< /tab >}}

{{< /tabs >}}

## Step 8: Build the Context Graph

AutoGraph builds the graph in three stages. First, it groups the documents by
topic with your embedding model. Then you choose how thoroughly to process them,
and AutoGraph uses your chat model to generate a list of entity types for the
documents. Finally, your chat model extracts the entities of these types and the
relationships between them.

{{< tabs "interface" >}}

{{< tab "Web Interface" >}}
1. Click **Build Corpus Graph** to group the documents. This takes less than a
   minute. Then the project overview opens.
2. On the **Knowledge Graph** card, click **Generate strategies**.
3. Drag the **Complexity** slider to **Deep & thorough** and click
   **Generate strategies**. With this setting, AutoGraph extracts entities and
   relationships from all documents.
4. The **Review strategies** step shows one cluster with the **GraphRAG**
   strategy and the number of entity types that were generated. Click
   **Continue to build**.
5. Leave **Parallel builds** at `1` and click **Build Knowledge Graph**. This is
   the longest stage and takes 10 to 15 minutes. You can leave the page and come
   back.

When the build is done, *Knowledge Graph built* is displayed. Click
**Go to overview**.
{{< /tab >}}

{{< tab "HTTP API" >}}
First, let AutoGraph compare the documents and group them by topic. This uses
your embedding model:

```sh
curl -sSk https://localhost:8529/autograph/$AUTOGRAPH_ID/v1/corpus/builds \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"categories": ["physicists"]}' | jq
```

Wait a minute for this to finish. Then generate the entity types. Set the
`complexity` to `very_high` to include all documents:

```sh
curl -sSk https://localhost:8529/autograph/$AUTOGRAPH_ID/v1/rag-strategizer/analyze \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "project": "self-hosted-models",
    "categories": ["physicists"],
    "complexity": "very_high"
  }' | jq
```

Wait another minute. Finally, let your chat model extract the entities and the
relationships between them:

```sh
curl -sSk https://localhost:8529/autograph/$AUTOGRAPH_ID/v1/orchestrate \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "project": "self-hosted-models",
    "categories": ["physicists"],
    "replicas": 1
  }' | jq
```

This is the longest stage and takes 10 to 15 minutes. To check the progress,
copy the `orchestrationId` from the response into the following command. Repeat
it until the `status` is `completed`:

```sh
curl -sSk https://localhost:8529/autograph/$AUTOGRAPH_ID/v1/orchestrate/<orchestrationId> \
  -H "Authorization: Bearer $TOKEN" | jq
```

{{< tip >}}
Starting with version 4.4.0 of the data platform, you can check the status of
all stages with a single command:

```sh
curl -sSk https://localhost:8529/autograph/$AUTOGRAPH_ID/v1/projects/self-hosted-models/operations \
  -H "Authorization: Bearer $TOKEN" | jq '.operations[] | {type, status, statusText}'
```

The build is done when the `status` of `orchestrate` is `succeeded`. See
[Job progress](../autograph/reference/job-progress.md).
{{< /tip >}}

Your Context Graph is ready. Check how many entities and relationships your
model found:

```sh
curl -sSk https://localhost:8529/autograph/$AUTOGRAPH_ID/v1/projects/self-hosted-models/overview \
  -H "Authorization: Bearer $TOKEN" | jq .knowledgeGraph
```

The output looks similar to the following:

```json
{
  "name": "self-hosted-models_kg",
  "status": "built",
  "entityCount": 18,
  "relationshipCount": 58,
  "stale": false,
  "newCategories": [],
  "removedCategories": []
}
```

Your numbers can differ, because a model doesn't return exactly the same result
every time. To explore the entities, open the project in the web interface and
click **Open in Graph Visualizer** on the **Knowledge Graph** card.
{{< /tab >}}

{{< /tabs >}}

## Step 9: Start AutoRAG

AutoRAG answers questions from the graph. To find the matching passages, it
needs the same embedding model that AutoGraph used to build the graph. The chat
model can be a different one.

{{< tabs "interface" >}}

{{< tab "Web Interface" >}}
1. In the project overview, click **Deploy a retriever**, then open the
   **Deploy retriever** form.
2. In the **Chat LLM** section, enter the same values as before:
   - **Provider**: **Custom (OpenAI-compatible)**
   - **Model**: `context-graph-chat`
   - **API URL**: `http://host.docker.internal:11434/v1`
   - **Chat API key**: Select the secret that you created in Step 7.
3. In the **Embedding** section, the provider, the model, and the URL are
   already set to those of your graph. Select the same secret as the
   **Embedding API key**.
4. Click **Deploy retriever**.

The retriever takes 5 to 10 minutes to start. Reload the page after that time.
You can continue when the retriever is marked as **live**.
{{< /tab >}}

{{< tab "HTTP API" >}}
Start AutoRAG with the same `models.json` file:

```sh
curl -sSk https://localhost:8529/_platform/acp/v1/graphragretriever \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d @models.json | jq
```

Store the last part of the `serviceId` in a variable again:

```sh
AUTORAG_ID="<id>"
```

AutoRAG takes several minutes to start. Repeat the following command until the
status is `OK`:

```sh
curl -sSk https://localhost:8529/graphrag/retriever/$AUTORAG_ID/v1/health \
  -H "Authorization: Bearer $TOKEN"
```
{{< /tab >}}

{{< /tabs >}}

## Step 10: Ask questions

{{< tabs "interface" >}}

{{< tab "Web Interface" >}}
1. Keep **Instant** selected. It suits questions about a specific person or
   thing.
2. Enter `What did Heisenberg contribute to physics?` and submit the question.
   The first answer can take a minute.

The answer names quantum mechanics and the uncertainty principle, which are both
in your documents. The **Provenance** panel shows where the answer came from:
the source text under **Citations** and the part of the graph that was used
under **Graph**.

![An answer about Heisenberg with a citation of the source text](../../images/self-hosted-llms-answer.png)

Now check that the answers come from your documents. Click **New question** and
ask something that they don't cover, such as
`Who won the football game last night?`.

AutoRAG tells you that the documents contain no information about it, instead of
making up a result.
{{< /tab >}}

{{< tab "HTTP API" >}}
Ask your first question. With `"query_type": 2`, AutoRAG uses
[Local Search](../autorag/search-methods/local-search.md), which suits questions
about a specific person or thing. The first answer can take a minute:

```sh
curl -sSk https://localhost:8529/graphrag/retriever/$AUTORAG_ID/v1/graphrag-query \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "What did Heisenberg contribute to physics?",
    "query_type": 2,
    "use_llm_planner": false
  }' | jq -r .result
```

The answer names quantum mechanics and the uncertainty principle, which are both
in your documents. For example:

```
Werner Heisenberg contributed significantly to physics by formulating the
uncertainty principle, a fundamental concept in quantum mechanics.
```

Now check that the answers come from your documents. Ask something that they
don't cover:

```sh
curl -sSk https://localhost:8529/graphrag/retriever/$AUTORAG_ID/v1/graphrag-query \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "Who won the football game last night?",
    "query_type": 2,
    "use_llm_planner": false
  }' | jq -r .result
```

AutoRAG tells you that the documents contain no information about it, instead of
making up a result.
{{< /tab >}}

{{< /tabs >}}

Try a few questions of your own and compare the answers with the documents. This
is also a good way to choose a model for your own content.

## Clean up

{{< tabs "interface" >}}

{{< tab "Web Interface" >}}
Click the trash icon in the top right corner of the project and confirm with
**Delete**. This permanently deletes the project with its graph, its uploaded
documents, and the AutoGraph and AutoRAG services.
{{< /tab >}}

{{< tab "HTTP API" >}}
Remove AutoRAG and AutoGraph. The project and the graph stay in the database:

```sh
curl -sSk -X DELETE https://localhost:8529/_platform/acp/v1/service/arangodb-graphrag-retriever-$AUTORAG_ID \
  -H "Authorization: Bearer $TOKEN" | jq

curl -sSk -X DELETE https://localhost:8529/_platform/acp/v1/service/arangodb-autograph-$AUTOGRAPH_ID \
  -H "Authorization: Bearer $TOKEN" | jq
```
{{< /tab >}}

{{< /tabs >}}

If you no longer need the models, delete them to free the disk space:

```sh
ollama rm context-graph-chat qwen2.5:7b nomic-embed-text
```

Stop Ollama:

```sh
brew services stop ollama
```
