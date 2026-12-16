---
title: The AutoGraph Studio web interface
menuTitle: Web Interface
weight: 10
description: >-
  Learn how to create, configure, and run a complete AutoGraph workflow in the web interface
---
{{< tag "Agentic AI Suite" >}}

Learn how to use AutoGraph Studio to build a Context Graph from your documents.
AutoGraph analyzes your content, builds a Corpus Graph, and generates the
strategies for a Knowledge Graph. AutoRAG then deploys the retrievers that
answer questions from that Context Graph.

The workflow has two stages:

1. **AutoGraph**: Builds your Context Graph. This can be your finish line.
2. **AutoRAG**: Deploys retrievers so your agents and applications can answer
   questions from that Context Graph.

## Open AutoGraph Studio

1. From the left-hand sidebar, select the database where you want to create the
   project. You can switch to a different database at any time if you want to
   work elsewhere.
2. In the **Agentic AI Suite** section of the left-hand sidebar, click
   **AutoGraph Studio**.

{{< info >}}
This page describes how to build a Context Graph from scratch. To keep it up to
date afterwards, you can add and delete whole categories in the web interface.
To insert, replace, or delete individual documents, you need to use the API. See
[Incremental Graph Updates](incremental-graph-updates/_index.md).
{{< /info >}}

## Create an AutoGraph project

1. Open the **New project** dialog. What the **AutoGraph Studio** view shows
   depends on whether the current database already has projects:

   - If the database has no projects, AutoGraph Studio opens on a centered entry
     point with the headline *Create your first AutoGraph Studio project*, a
     short description with the supported file types, a **Create project**
     button, and a **Discover more** link. Click **Create project**.

     ![The AutoGraph Studio entry point of a database without projects](../../images/autograph-ui-studio-empty.png)

   - If the database has projects, they are listed in a table with their
     **Name**, **Description**, and **Actions**. Click a column header to sort,
     use **Filters** to narrow the list, and click a project name to open it.
     Click **+ New Project** to create another project.

     ![The AutoGraph Studio view listing the projects of a database](../../images/autograph-ui-projects-list.png)

2. The **New project** dialog opens. Enter a **Project name** and, optionally,
   a **Description** of what this project's knowledge base is for.

   The project name must start with a letter and can only contain letters,
   numbers, underscores, and hyphens. Spaces are not allowed. It must be
   between 1 and 63 characters long.

   ![The New project dialog with a project name entered](../../images/autograph-ui-new-project.png)

3. Click **Create**.

The project opens the three-step setup wizard: **Documents**, **Configure**,
and **Build**.

## Add your documents

In the **Documents** step, you upload documents into categories. Each upload
becomes a category that you name and can edit later. Documents are uploaded to
the project when you continue to the next step.

![The empty Documents step of the AutoGraph setup wizard](../../images/autograph-ui-documents.png)

1. Click **Upload files** to select individual files, or **Upload folder** to
   upload an entire folder. You can also drag files or a folder anywhere onto the
   panel. Supported file formats are:
   - **Text files**: `.txt`, `.md`
   - **PDF files**: `.pdf`, including scanned documents
   - **Office documents**: `.docx`, `.pptx`, `.doc`, `.ppt`

   For details, especially around image extraction, see
   [Format support](document-conversion.md#format-support).
2. The **Name this category** dialog opens and lists the files you selected.
   Enter a short, unique **Category name** that describes what these files
   cover, for example `architecture` or `release-notes`. You can edit it later.

   ![The Name this category dialog listing the selected files](../../images/autograph-ui-name-category.png)

3. Click **Upload # files**.
4. The files appear grouped under the category with a **Pending** status and
   their file size.

   ![The uploaded files grouped under a category with a Pending status](../../images/autograph-ui-documents-pending.png)

   You can:
   - Use the **Search files by name** field and the **Category** dropdown to
     filter the list.
   - Remove a single file or delete a whole category with the trash icon next to
     it.
   - Repeat the upload to add more categories. Every upload opens its own
     **Name this category** dialog, and the files you already staged stay pending
     in the background. The footer counts them across all categories, for example
     *17 pending upload*.

     ![The Name this category dialog of a second upload](../../images/autograph-ui-name-category-second.png)

     ![The Name this category dialog of a third upload](../../images/autograph-ui-name-category-third.png)

5. Click **Configure LLM**. The documents are uploaded to the project, with the
   progress reported as *Uploading `<N>` documents…*, and the wizard continues to
   the configuration step automatically.

   The categories are listed with their file counts once the upload completes.

   ![The Documents step with three uploaded categories](../../images/autograph-ui-documents-uploaded.png)

{{< tip >}}
If you drop a folder, its name is used as the category name. For loose files,
you name the category yourself.
{{< /tip >}}

## Configure the LLM provider

In the **Configure** step, choose the LLM provider used to build the Corpus
Graph. A banner confirms what you are building from, for example
*Building from 19 documents across 3 categories*. A callout summarizes what
happens after you click **Start build**: the AutoGraph service is deployed with
these settings, and you can then build the Corpus Graph from your uploaded
documents. When the Corpus Graph is built from all of your files, the wizard
finishes at your project overview, where you can generate retrieval strategies
and build the Knowledge Graph.

![The Configure step of the AutoGraph setup wizard](../../images/autograph-ui-configure.png)

{{< warning >}}
The Corpus Graph is built with the provider configuration you set here. You can
[change it later](#change-the-provider-or-key), but the change only applies to
future builds and queries. To re-process what you already built, rebuild the
Corpus Graph.
{{< /warning >}}

{{< tabs "llm-provider" >}}

{{< tab "OpenAI" >}}
1. In the **Chat model** section, select **OpenAI** from the **Provider**
   dropdown menu.
2. Select the model you want to use from the **Model** dropdown menu.
   The default is `gpt-5.4-nano`.
3. In the **API key** field, search for a saved secret or add a new one. Keys are
   managed in the [Secrets Manager](../secrets-manager.md).
4. Optionally, select **Use a separate key for embeddings** to configure a
   separate provider and key for the embedding model. This adds a **Provider**
   dropdown menu and an **Embedding key** field to the **Embeddings** section.
   Otherwise, embeddings use your chat provider and key, as the hint below the
   **Embeddings** section states.
5. In the **Embeddings** section, select the **Embedding model**
   (`text-embedding-3-small` or `text-embedding-3-large`).
6. In the **Multimodal** section, select the **Multimodal model**. This model
   describes images in your documents during the build. Keep
   **Provider default** or select a specific model.
7. Click **Start build**.
{{< /tab >}}

{{< tab "Custom (OpenAI-compatible)" >}}
1. In the **Chat model** section, select **Custom (OpenAI-compatible)** from the
   **Provider** dropdown menu.
2. Enter the URL of your OpenAI-compatible endpoint and the **Model** name.
3. In the **API key** field, search for a saved secret or add a new one. Keys are
   managed in the [Secrets Manager](../secrets-manager.md).
4. Optionally, select **Use a separate key for embeddings** to configure a
   separate endpoint and key for the embedding model.
5. Configure the **Embeddings** and **Multimodal** sections as needed.
6. Click **Start build**.
{{< /tab >}}

{{< /tabs >}}

{{< info >}}
Every required key must be set before the build can start. The footer tells you
what is missing, for example *Enter the chat API key to continue*.
{{< /info >}}

Clicking **Start build** moves the wizard to the **Build** step and deploys the
AutoGraph service with these settings. The Corpus Graph itself is built in the
next step, once the service is up and you click **Build Corpus Graph**.

For more details, see [LLM Configuration](llm-configuration.md).

## Track the progress of a build

Building the Corpus Graph, generating strategies, and building the Knowledge
Graph can each take from minutes to hours for large document sets. They run in
the background, so you can leave the page and come back. While one of them
runs, a progress card shows how far it is:

- The title says what the build is doing. For the Corpus Graph, it names the
  current step, for example *Embedding and saving documents*. Below it, a count
  shows the work done so far where there is one, for example
  *0 of 5 topics analyzed*.
- The progress bar and the percent show how far the whole build is.
- *Last update* shows when the build last reported. A recent time means that
  the build is still working, even when the percent does not move for a while.
- Click **Steps** to see every step of the build, with the steps that are done,
  the step that is running, and the steps that have not started yet.

For how the progress is computed, see [Job Progress](reference/job-progress.md).

## Build the Corpus Graph

The **Build** step shows the two operations it performs. For details on what
happens during the corpus build, see [Corpus Build](reference/corpus-build.md).

1. **Deploy AutoGraph service**: The service is deployed, showing
   *Deploying AutoGraph service…* and a **Running** status.

   ![The Build step of the AutoGraph setup wizard deploying the service](../../images/autograph-ui-build.png)

   The interface then waits for the service to respond, showing
   *Checking service status…* and *Service deployed — waiting for it to
   respond. This might take up to 10 minutes.* The **AutoGraph service ID** is
   displayed, for example `arangodb-autograph-wdpdd`.

   Wait for the confirmation message *AutoGraph service deployed*.

   ![The Build step with the AutoGraph service deployed](../../images/autograph-ui-build-deployed.png)

2. Click **Build Corpus Graph**.
3. **Build Corpus Graph**: Your documents are extracted into the Corpus Graph.
   The progress card shows the step that is running, from *Reading your files* to
   *Finishing*, see
   [Track the progress of a build](#track-the-progress-of-a-build).

   ![The Build step building the Corpus Graph, with the steps expanded](../../images/autograph-ui-build-corpus.png)

   When the build completes and all files were read, a *Corpus Graph ready*
   notification appears and the project overview opens. If files could not be
   read, you stay in the wizard to fix them first, see
   [If files cannot be read](#if-files-cannot-be-read).

If the build does not finish as expected, see
[If a build does not finish as expected](#if-a-build-does-not-finish-as-expected).

## The project overview

The project overview is the home of your project. It has the following sections:

- **Context Graph**: The Corpus Graph and the Knowledge Graph.
- **Categories**: The documents in the project, grouped by category.
- **Model & credentials**: The provider and models used by the build.
- **AutoRAG**: Deploy retrievers against your Context Graph.

![The project overview of an AutoGraph project](../../images/autograph-ui-project-overview.png)

Your Context Graph is the Corpus Graph together with the Knowledge Graph.
Everything AutoGraph generates in the **Context Graph** section is part of it.
The credentials and retriever services shown alongside them configure and serve
the Context Graph, but are not part of it.

## Explore the Corpus Graph

The **Corpus Graph** card shows the graph name (for example
`<project>_CorpusGraph`) and how many documents and clusters it holds.

Click **Open in Graph Visualizer** to inspect the graph. You can search and add
nodes to the canvas, run queries, change the layout, and style node types by
color, icon, and label, including attribute-based rules. For more information,
see [Graph Visualizer](../graph-visualizer.md).

![The Corpus Graph of a project in the Graph Visualizer](../../images/autograph-ui-corpus-visualizer.png)

## Add more documents

You can add documents to an existing project at any time.

1. In the **Categories** section, click **+ Add new category**.
2. The **Add a new category** dialog opens. Drop files or a folder in the upload
   area, or use the **Choose files** and **Choose folder** buttons. Each upload
   becomes its own category, which you name next.
3. The staged categories are listed below the upload area. Use the pencil icon to
   rename a category, the trash icon to drop it, and the cross icon to remove a
   single file.
4. Click **Add `<N>` categories**.

Added categories are staged as pending. They are listed with a
**pending build** badge and an **Undo** button, and a
*Pending changes; update the Corpus Graph* banner appears at the top of the
project listing the changes.

To include them in your Context Graph, click **Update Corpus Graph**. The banner
shows *Updating Corpus Graph* and the affected categories are marked with
*building…* while the update runs. You can leave the page and come back. A
*Corpus Graph rebuilt* notification confirms that your category changes are
live. To drop the staged categories instead, click **Discard changes** in the
banner before you start the update.

If some of the new files cannot be read, the Corpus Graph is updated without
them, and a card at the top of the project overview lists them. See
[If files cannot be read](#if-files-cannot-be-read).

To delete a category, click the trash icon next to it in the **Categories**
section. The deletion is also a pending change that takes effect when you click
**Update Corpus Graph**.

## Generate strategies and build the Knowledge Graph

The **Knowledge Graph** card shows the graph name (for example `<project>_kg`)
and whether the Knowledge Graph is built. Once it is, the card reports how many
entities and relationships it contains. The RAG Strategizer analyzes the
Corpus Graph and generates the import strategies per cluster. For details on how
strategies are determined, see [RAG Strategizer](reference/rag-strategizer.md).

Click **Generate strategies** on the **Knowledge Graph** card to open a
three-step wizard: **Configure**, **Review**, and **Build**.

{{< info >}}
If the Corpus Graph changed after you generated strategies, the button is called
**Update strategies**. The button is disabled while there are pending changes,
while the Corpus Graph is being updated, and while a category has files that
could not be read. Update the Corpus Graph first so that the strategies cover
your latest documents. If files could not be read,
[upload their category again](#if-files-cannot-be-read) first.
{{< /info >}}

### Configure strategy generation

**Complexity** sets the GraphRAG ↔ VectorRAG mix the strategizer applies across
your corpus. The strategizer partitions each category into clusters and assigns
every cluster the strategy that fits it. Drag the slider between
**Fast & cheap** and **Deep & thorough**:

| Level | Label | What it does |
|-------|-------|--------------|
| Fast & cheap | Vector only | Every cluster uses VectorRAG: chunks are embedded directly, without entity extraction. Cheapest and fastest to build. |
| Balanced | Balanced graph | The strategizer chooses GraphRAG or VectorRAG per cluster based on its content, for a mix of both. |
| Thorough | Mostly graph | GraphRAG for most clusters, for richer entity graphs and more relationships at higher cost. |
| Deep | Graph + images | GraphRAG for every cluster, with image extraction always on. The most thorough and most expensive setting. |

Two intermediate stops between these levels let you fine-tune the mix.

**Extract images from documents** pulls entities and descriptions out of images
during the import, at extra cost. It needs a graph-heavy strategy: the checkbox
is disabled below **Thorough** and always on at **Deep**.

The **Estimated cost** card shows the relative cost of your selection, which
scales with how much you lean on GraphRAG and with image extraction.

![The Configure step of the strategy generation wizard](../../images/autograph-ui-strategies-configure.png)

Click **Generate strategies**. The wizard moves to **Review** and shows the
progress card with *Choosing strategies* and the number of topics analyzed so
far. Generation runs in the background, so you can leave the page and come
back.

![The strategy generation wizard choosing strategies, with the steps expanded](../../images/autograph-ui-strategies-generating.png)

### Review strategies

The **Review strategies** step lists each category and the clusters below it,
with the assigned **Strategy**, the size of its **Ontology**, and the number of
**Documents**. Every category row summarizes its clusters, for example
*1 cluster · 1 GraphRAG · ontology: 12 types*. Your edits here are staged and
applied when you build. The footer counts them, for example
*1 staged edit — applied on build*, and edited rows are marked with an
**edited** badge.

![The Review strategies step of the strategy generation wizard](../../images/autograph-ui-strategies-review.png)

- Click **Edit** on a cluster to open its editor. You can switch the strategy
  **Type** between **GraphRAG** and **VectorRAG**, toggle
  **Extract images from documents** for GraphRAG clusters, and add, rename, or
  remove entity types under **Ontology — entity types**. Use **Prev** and
  **Next** to move between clusters.
- Click **Override** on a category to set one shared entity-type list for all of
  its GraphRAG clusters. The button is disabled while a category has no GraphRAG
  clusters; switch a cluster to GraphRAG first.
- To change the overall mix instead of individual clusters, click
  **adjust the complexity and regenerate**.

{{< info >}}
VectorRAG clusters have no ontology to customize and do not extract images.
Switch a cluster to **GraphRAG** to build entities and relationships from it.
{{< /info >}}

Click **Continue to build** when you are happy with the strategies, or
**Back to configure** to change the complexity and regenerate.

{{< warning >}}
If a GraphRAG cluster has no entity types, a dialog lists the affected clusters.
The build does not fail, but those clusters import with the generic fallback
ontology (`ORGANIZATION`, `PERSON`, `GEO`, `EVENT`) instead of entity types
tailored to your documents. Click **Cancel** to add entity types in the cluster
editor or via the category's **Override**, or **Build anyway** to continue.
{{< /warning >}}

### Build the Knowledge Graph

The **Build** step imports every cluster with its assigned strategy: GraphRAG
clusters extract entities and relationships, VectorRAG clusters embed chunks. It
names what it is about to build, for example
*Building 2 GraphRAG clusters and 1 VectorRAG cluster*. For details, see
[Orchestration](reference/orchestration.md).

Set **Parallel builds** to the number of clusters to import at the same time.
More parallel builds finish faster but put more load on the service. The default
is `1`.

![The Build step of the strategy generation wizard](../../images/autograph-ui-kg-build.png)

Click **Build Knowledge Graph** to start the import. The Knowledge Graph is
built in parts, and the progress card shows how many parts are done.
**Parts in progress** lists the parts that are being built right now, and what
each of them is doing, for example *Indexing* or *Writing to the database*. The
build runs in the background, so you can leave the page and come back.

To stop the build, click **Cancel build** and confirm. Stopping can take up to
3 minutes, and the parts that are already built are kept. When you start the
build again, it builds only the parts that are missing.

![The strategy generation wizard building the Knowledge Graph, with the parts in progress](../../images/autograph-ui-kg-building.png)

When the import finishes, *Knowledge Graph built* is displayed. Click
**Go to overview** to return to the project, where the **Knowledge Graph** card
now shows the graph as built.

{{< tip >}}
You can explore the Knowledge Graph in the
[Graph Visualizer](../graph-visualizer.md) at any time.
{{< /tip >}}

![The Knowledge Graph of a project in the Graph Visualizer](../../images/autograph-ui-kg-visualizer.png)

## If a build does not finish as expected

When something interrupts a build, the progress card shows a message that says
what happened, and a button for the next step when there is one. The
situations fall into four groups:

- **The build is still working.** For example, it waits for files to be read,
  or it resumes after the service restarted. Your work so far is kept, and you
  don't need to do anything.
- **The build ended, but you can start it again.** For example, after it was
  cancelled or stopped, or after a temporary problem with the LLM provider.
  Click **Start again**. A Knowledge Graph build then builds only the parts
  that are still missing.
- **Something needs fixing first.** For example, an API key that was rejected,
  or a project without strategies. Fix it as the message describes, then start
  again. For files that could not be read, see
  [If files cannot be read](#if-files-cannot-be-read).
- **Another build is already running.** Wait for it to finish, then start
  yours.

For the details of each situation, see
[Job Progress](reference/job-progress.md).

### If files cannot be read

If some files cannot be read, for example because they are password protected,
the Corpus Graph is built without them. The card lists them under
**Skipped files**, grouped by [reason](reference/job-progress.md#skipped-files).
If no file can be read, the build fails with *No file could be read*.

To add the skipped files, upload their category again after the build finishes.

{{< warning >}}
When you start the build in the last step, all files stored for the category are
deleted first, and then the files you selected are uploaded. Select all files of
the category, not only the ones you fixed.
{{< /warning >}}

1. Fix the files, for example by removing the password. Leave out any file that
   you can't fix.
2. On the card, click **Upload category again**.
3. Add all files of the category, including the ones that were read before, and
   click **Replace category**. Nothing is deleted yet.
4. Start the build:
   - **In the setup wizard**: Click **Start again** on the card, and keep the
     page open until the upload finishes. If the upload fails, click
     **Start again** to retry.
   - **On the project overview**: Click **Update Corpus Graph** in the banner.

A Knowledge Graph build can also skip files. To add those, see
[Skipped files](reference/job-progress.md#skipped-files).

## Change the provider or key

The **Model & credentials** card lists the **Provider**, **Chat model**,
**Embedding model**, and **Multimodal model** of your project.

1. In the **Model & credentials** section of the project overview, click
   **Change provider or key**.
2. In the dialog, select a different chat **Provider** or **Model**, or pick
   another saved **API key** to rotate the key in use. Keys are managed in the
   [Secrets Manager](../secrets-manager.md).
3. Confirm the change.

Changes apply to the running service right away and only affect future builds
and queries, as the dialog states. Your existing Corpus Graph and Knowledge Graph
are kept as they were built.

## Deploy an AutoRAG retriever

Retrievers let your agents and applications ask questions against your Context
Graph. You can deploy one or as many as you wish.

{{< info >}}
AutoRAG is the second stage. There is nothing to query until your Context Graph
is ready. **Deploy a retriever** stays disabled until the Knowledge Graph is
built, and the **Retrievers** panel points you back to the overview to build it.
{{< /info >}}

1. Open the **Retrievers** panel from the document icon in the project sidebar,
   or click **Deploy a retriever** in the **AutoRAG** section of the project
   overview.
2. In the **Retriever services** list, click **+ Deploy**. Until you deploy one,
   the panel reports *No retriever services yet* and offers a
   **Deploy retriever** button as well.

   ![The Retrievers panel without any deployed retriever](../../images/autograph-ui-retrievers-empty.png)

3. In the **Deploy retriever** form, configure the following:
   - **CHAT LLM**: The **Provider** (for example **OpenAI**), the
     **Chat model** (for example **GPT-5.4 Nano**), and the **Chat API key**.
   - **EMBEDDING**: The **Provider** and **Embedding model**, and the **URL**
     for a custom provider, are locked to your corpus build, because the
     retriever must embed queries with the same provider and model that the
     import used. You can only change the **Embedding API key**.
   - Both key fields are required and independent of each other. Select a saved
     key or add a new one for each. Keys are managed in the
     [Secrets Manager](../secrets-manager.md).

   ![The Deploy retriever form with the chat and embedding configuration](../../images/autograph-ui-deploy-retriever.png)

4. Click **Deploy retriever**.

The retriever appears in the **Retriever services** list. Retrievers have no
name of their own, so each is listed by its service ID without the
`arangodb-graphrag-retriever-` prefix, next to a colored status dot. Hover over
the dot for the status:

| Dot | Status | Meaning |
|-----|--------|---------|
| Green | Live | Ready to answer. |
| Yellow | Deploying | Starting up. This usually takes about a minute. |
| Red | Failed to start | Deployed, but not answering its health check. |
| Red | Failed to deploy | The service never came up. |

Select the retriever to see its full service ID and an **initializing** to
**live** status in the playground header.

## Ask questions against your Context Graph

Select a retriever from the list to open its question composer and its past
questions, then click **New question**. A retriever that has not answered
anything yet is listed as *No runs yet*, and one that is still starting up as
*Run history loads once the retriever is live*. Past questions are marked with
the mode they ran in.

{{< info >}}
Until the service is ready to answer, a panel takes the place of the composer:
*Your retriever is starting up — wait 1 min until the retriever is started.* If
the service does not come up, the panel reports *This retriever isn't responding*
with a **Check again** button, or *This retriever failed to start*.
{{< /info >}}

1. Choose a [search mode](../autorag/search-methods/_index.md):
   - **Instant**: Single-pass retrieval that combines semantic and lexical search
     with graph expansion. Lower latency, narrower coverage.
   - **Deep Search**: Multi-hop, LLM-planned retrieval. Higher latency, broader
     coverage.
2. Optionally, use the buttons next to the mode chips to shape the request.
   Active toggles show a cross that clears them again. For the underlying
   settings, see the [retriever parameters](../autorag/parameters.md).
   - **Add to query** (`+`): Attach extra context to the question you are asking.
     Once you change any option, the menu also offers **Reset to defaults**.
   - **Include metadata** (document icon): Return the retrieval metadata
     alongside the answer.
   - **Show citations** (book icon): Include inline citations in the answer.
     Citations are built from the retrieval metadata, so this toggle is disabled
     while **Include metadata** is off, and turning **Include metadata** off
     clears it.
   - **Use cache**: Answer from the retriever's cache when a similar question has
     been asked before, and store this answer for later questions. This saves an
     LLM round trip on repeated questions, but a cached answer reflects your
     Context Graph as it was when the answer was first generated. It is off by
     default.
   - **Response instruction**: Tell the model how to shape the answer, for
     example `Concise answer in 2-3 sentences` or
     `Provide detailed analysis with examples`. Without one, the default
     instruction for the search mode applies. Instant Search, for instance, aims
     for 60 words.
3. Select the chat model for the answer from the model dropdown menu, for example
   **GPT-5.4 Nano**.
4. Enter your question in the **Ask anything about your Context Graph** field and
   submit it, or click one of the **Suggested questions**.

When **Show citations** is on, the claims in the answer link back to the exact
source chunks they came from.

![The question composer of a deployed AutoRAG retriever](../../images/autograph-ui-retriever.png)

### See where an answer came from

Next to the answer itself, the **Provenance** tab shows the evidence the
retriever used to produce it, so you can verify a claim instead of taking it on
trust. It has the following views:

- **Citations**: The source passages the answer is built from, numbered to match
  the inline `[1]`, `[2]` markers in the text, for both search modes. Each entry
  names the document the passage comes from and shows the retrieved chunk itself,
  so you can compare a claim against the original wording. Documents imported
  with a canonical URL link out to it, see
  [`citable_url`](importer/parameters.md#file-source-parameters).
  Each entry also offers **Open document in database**.

  ![The Citations view of the Provenance panel](../../images/autograph-ui-provenance-citations.png)

- **Graph**: The part of your Context Graph the answer was drawn from: the
  entities and relationships the retriever traversed to assemble it. This is
  where a GraphRAG answer differs from a plain vector search: you see the
  connections that produced the answer, not just the matching text. The view
  counts what it holds, for example *207 entities* and *227 relationships*.

  ![The Graph view of the Provenance panel](../../images/autograph-ui-provenance-graph.png)

  Use the expand icon to open the slice as a **Context Graph slice** dialog, or
  **Open in Visualizer** to explore it in the
  [Graph Visualizer](../graph-visualizer.md).

  ![The Context Graph slice dialog of an answer](../../images/autograph-ui-provenance-graph-expanded.png)

- **Trace**: Only shown for **Deep Search** answers. Deep Search splits your
  question into sub-questions and runs each step with the tool it selected for
  it, and the trace reports that work. Its header counts the steps and the tools
  involved, including the ones that failed, for example
  *5 steps · 4 of 6 tools used · 1 failed*. Tools come from the `Tools` collection
  and are defined manually; see
  [Tool configuration](../autorag/search-methods/custom-retriever.md#tool-configuration).

Each view needs the data it displays, so the tabs are only there if the answer
carries it: **Graph** and **Trace** require **Include metadata**, and
**Citations** requires **Include metadata** together with **Show citations**.
Both toggles are on by default. If you turn them off, the tabs disappear and the
panel names the toggle to switch back on instead.

{{< tip >}}
Provenance is per question. Open a past question from the list to review the
citations and graph context of the answer it produced at the time.
{{< /tip >}}

## Manage retriever services

The **Retriever services** section of the **Retrievers** panel lists all
deployed retrievers with their status and past questions.

- Click **+ Deploy** to add another retriever with a different configuration.
- Use the menu next to a retriever for **Edit retriever** and
  **Delete retriever**. Both are only available while the service is live. A
  tooltip explains why they are disabled otherwise.
- Use the chevron between the list and the composer to collapse the list.

**Edit retriever** reopens the deploy form in edit mode, to update this
retriever's chat model, provider, or keys. Click **Save changes** to apply them
to the running service. No redeployment is needed.

Each retriever has its own chat model, provider, and keys, so you can deploy
several to compare models, for example. The search mode and response instruction
are set for each question, see
[Ask questions against your Context Graph](#ask-questions-against-your-context-graph).
For more details, see the [AutoRAG](../autorag/_index.md) reference
documentation.
