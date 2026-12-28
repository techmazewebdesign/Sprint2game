/* Level data. Levels come from the Sprint 2 learning material: the stations are steps of the
   roadmap, the faults are its keywords going wrong. No app scenarios.
   Add a level by adding an object here; the engine validates it at startup. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PipelineMissions = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var ANSWERS = {
    answerLabels: { complete: 'complete answer', half: 'half an answer', outdated: 'outdated answer', canned: 'saved answer, wrong topic' },
    answerTexts: {
      complete: 'A complete answer about {topic}, taken from the current notes.',
      half: 'Half an answer about {topic}. The sentence stops in the middle.',
      outdated: 'An answer about {topic} taken from an old draft that the current notes contradict.',
      canned: 'The saved answer about another topic, whatever was asked.'
    }
  };
  function fields() {
    return { topic: { label: 'topic' }, source: { label: 'source', from: 1 }, chunk: { label: 'chunk', from: 2 }, answer: { label: 'answer' } };
  }

  var practice = Object.assign({
    id: 'practice-pipe',
    title: 'Practice pipe',
    scenario: 'How the game works',
    tag: 'PRACTICE', wallTags: ['follow the flow', 'pick a tool', 'fix the cause'],
    guided: true,
    stations: ['Question', 'Load', 'Chunk', 'Generate', 'Deploy gate'],
    layout: { points: [[-8, 0, 8], [-8, 0, 0], [-8, 0, -6], [0, 0, -6], [9, 0, -6], [9, 6, -6], [9, 6, 3]], stationAt: [0, 1, 3, 4, 6], lifts: [] },
    requestText: 'What is a token?',
    ticket: 'Someone asks the pipeline "What is a token?". The notes hold a full answer, but only half of it comes out.',
    request: { topic: 'token', source: 'notes', chunk: 'whole', original: true },
    names: { token: 'tokens', prompt: 'prompts', chain: 'chains', model: 'chat models' },
    rerunText: 'Ask about prompts',
    rerunRequest: { topic: 'prompt', source: 'notes', chunk: 'whole' },
    rerunKeyword: null, evalKeyword: null,
    evalCases: [
      { label: 'Ask about chains', request: { topic: 'chain', source: 'notes', chunk: 'whole' } },
      { label: 'Ask about chat models', request: { topic: 'model', source: 'notes', chunk: 'whole' } }
    ],
    fields: fields(),
    compute: { atStation: 3, out: 'answer', fallback: 'complete', table: [{ when: { source: 'draft' }, value: 'outdated' }, { when: { chunk: 'cut' }, value: 'half' }] },
    gateFlow: 80,
    card: {
      about: 'A short practice pipe with nothing at stake. It shows every action once.',
      mission: 'Get a complete answer out of the pipe, then open the gate.',
      fix: 'One leftover and one leak, both harmless.',
      team: 'Practice is solo. In team play each engineer takes a station.',
      solo: 'Follow the note above the panels. It tells you the next useful action.',
      topics: 'How to play: follow the flow, pick a tool, repair the cause, prove it, deploy.'
    },
    keywords: [],
    faults: [
      {
        id: 'p-left', type: 'leftover', segment: 1, name: 'Leftover in the pipe', label: 'old draft note',
        hint: 'Select the lump after the Load station and inspect the capsule inside it.',
        effect: { field: 'source', op: 'set', value: 'draft' },
        exposed: 'The old draft slipped through on the next question. It has to come out of the pipe.',
        tools: {
          trace: { useful: true, text: 'A lump is slowing the current. Behind it sits a note that is not part of today\'s notes.' },
          compare: { useful: false, text: 'Everything that was loaded is still here. Nothing was lost, so this is not a leak.' },
          logs: { useful: true, text: 'load: read 2 files about tokens. One is marked "draft".' },
          inspect: { useful: true, text: 'Capsule "source: draft". An early draft that the finished notes replaced.' },
          source: { useful: true, text: 'The finished notes are the source. The draft is not in them any more.' }
        },
        repairs: [
          { id: 'remove', kind: 'fix', label: 'Remove the draft from the pipe', result: 'The draft is gone. The current runs freely here.' },
          { id: 'hide', kind: 'patch', label: 'Ignore it for this one question', result: 'This question now ignores the draft. The lump is still in the pipe.' },
          { id: 'through', kind: 'through', label: 'Let it through', result: 'The draft travels on to the next station.' },
          { id: 'back', kind: 'wrong', label: 'Send it back upstream', result: 'It came straight back. Sending it upstream does not delete it.' }
        ],
        review: {
          question: 'Why did the draft have to come out?',
          options: ['It is not part of the current notes, so it could end up in an answer', 'It made the pipe look untidy', 'Drafts are always shorter'],
          correct: 0,
          answer: 'A leftover is data that should not be there. If it reaches the answer, the pipeline says something its current sources do not support.',
          keyword: null
        }
      },
      {
        id: 'p-leak', type: 'leak', segment: 2, name: 'Crack in the pipe wall', label: 'the chunk is cut in half',
        hint: 'Select the crack after the Chunk station and trace the flow through it.',
        effect: { field: 'chunk', op: 'set', value: 'cut' },
        patchEffect: { atStation: 3, field: 'answer', op: 'canned', when: 'topic', is: 'token', value: 'complete', otherwise: 'canned' },
        exposed: 'The saved answer was about tokens. Asked about prompts, the pipe gave the token answer again. The crack is still open.',
        tools: {
          trace: { useful: true, text: '"chunk: whole" enters this stretch. "chunk: cut" leaves it. Half the sentence escapes through the crack.' },
          compare: { useful: true, text: 'The loaded note has the full sentence. The chunk that moves on stops in the middle of it.' },
          logs: { useful: true, text: 'chunk: cut every 50 characters, wherever that lands.' },
          inspect: { useful: true, text: 'Capsule "chunk: cut". It ends mid-sentence.' },
          source: { useful: false, text: 'The note itself is complete. The damage happens after loading, so the source cannot explain it.' }
        },
        repairs: [
          { id: 'whole', kind: 'fix', label: 'Cut at the end of a sentence, not mid-way', result: 'The crack is sealed. Whole sentences move on.' },
          { id: 'canned', kind: 'patch', label: 'Save a full answer for this question and return it at Generate', result: 'This question now gets a full answer. The crack is still there.' },
          { id: 'more', kind: 'wrong', label: 'Load the note a second time', result: 'Loading it twice gives two cut copies. The cut happens later.' }
        ],
        review: {
          question: 'What is the difference between a patch and a fix?',
          options: ['A patch is faster, so it is better', 'A patch hides the symptom for one case; a fix removes the cause for every case', 'There is no difference'],
          correct: 1,
          answer: 'Saving one answer made one question look right. Cutting at sentence ends makes every question right. The rerun is how you tell them apart.',
          keyword: null
        }
      }
    ]
  }, ANSWERS);

  var rag = Object.assign({
    id: 'rag-restore-source',
    title: 'Restore the source',
    number: 'Level 2',
    scenario: 'Level 2 \u00b7 Retrieval-Augmented Generation',
    tag: 'RAG', wallTags: ['chunk it', 'top-k', 'BM25', 'ground it'],
    stations: ['Question', 'Load', 'Chunk', 'Embed', 'Store', 'Retrieve', 'Augment', 'Generate', 'Deploy gate'],
    /* Three floors: a ladder from Embed up to Store, a lift from Augment up to Generate. */
    layout: { points: [[-14, 0, 12], [-14, 0, 0], [-14, 0, -8], [0, 0, -8], [10, 0, -8], [10, 7, -8], [10, 7, 2], [0, 7, 2], [-10, 7, 2], [-10, 14, 2], [-10, 14, -3], [6, 14, -3]], stationAt: [0, 1, 3, 4, 5, 7, 8, 9, 11], lifts: [8] },
    requestText: 'What does chunk overlap do?',
    ticket: 'A RAG pipeline answers questions from the Sprint 2 notes. Asked "What does chunk overlap do?", it returns half a sentence. The notes themselves are complete.',
    request: { topic: 'overlap', source: 'notes', chunk: 'whole', original: true },
    names: { overlap: 'chunk overlap', topk: 'top-k retrieval', embeddings: 'embeddings', bm25: 'BM25', hybrid: 'hybrid search' },
    rerunText: 'Ask about top-k retrieval',
    rerunRequest: { topic: 'topk', source: 'notes', chunk: 'whole' },
    rerunKeyword: 'regression-testing', evalKeyword: 'unseen-test-data',
    evalCases: [
      { label: 'Ask about embeddings', request: { topic: 'embeddings', source: 'notes', chunk: 'whole' } },
      { label: 'Ask about BM25', request: { topic: 'bm25', source: 'notes', chunk: 'whole' } },
      { label: 'Ask about hybrid search', request: { topic: 'hybrid', source: 'notes', chunk: 'whole' } }
    ],
    fields: fields(),
    compute: { atStation: 7, out: 'answer', fallback: 'complete', table: [{ when: { source: 'draft' }, value: 'outdated' }, { when: { chunk: 'cut' }, value: 'half' }] },
    gateFlow: 80,
    card: {
      about: 'A RAG pipeline built from the Sprint 2 roadmap: load, chunk, embed, store, retrieve, augment, generate. Its knowledge base is the Sprint 2 notes.',
      mission: 'Make the pipeline give a complete, grounded answer, then prove it on questions it has not seen.',
      fix: 'One leak and one leftover. Chunks are cut in the middle of sentences, and an old draft is stuck in the vector store.',
      team: 'Lead follows the flow from the question. Data works the Chunk and Store stations. Backend works Retrieve and Generate. Frontend checks what comes out and runs the rerun.',
      solo: 'Work downstream from the question: the leak at Chunk first, then the leftover in the store. You run the rerun and the evaluation yourself in this version.',
      topics: 'Fixed-size and recursive chunking, chunk size and overlap, vector storage, metadata, knowledge base, data cleaning, grounding.'
    },
    keywords: [
      { id: 'fixed-size-chunking', label: 'Fixed-size Chunking', section: '2.3 Chunking', about: 'Cutting text every N characters. Example: every 200 characters, wherever that lands. Simple, but it cuts sentences in half.' },
      { id: 'chunk-size', label: 'Chunk Size', section: '2.3 Chunking', about: 'How much text one chunk holds. Too small and a thought is split across chunks; too large and the chunk covers several topics at once.' },
      { id: 'chunk-overlap', label: 'Chunk Overlap', section: '2.3 Chunking', about: 'Repeating the end of one chunk at the start of the next. With overlap 0, a sentence on a boundary exists whole in no chunk at all.' },
      { id: 'recursive-chunking', label: 'Recursive Chunking', section: '2.3 Chunking', about: 'Splitting on the largest natural boundary first: paragraphs, then sentences, then words. It keeps sentences whole where fixed-size cutting does not.' },
      { id: 'vector-storage', label: 'Vector Storage', section: '2.5 Vector Databases', about: 'Where the embedded chunks live. Everything stored can be retrieved, including things that should have been deleted.' },
      { id: 'metadata-storage', label: 'Metadata Storage', section: '2.5 Vector Databases', about: 'Labels kept next to each vector, such as source, version and date. Without them you cannot tell a current note from an old draft.' },
      { id: 'knowledge-base', label: 'Knowledge Base', section: '2.1 RAG Fundamentals', about: 'The set of documents the pipeline is allowed to answer from. If a document is no longer in it, the pipeline should not use it.' },
      { id: 'data-cleaning', label: 'Data Cleaning', section: '2.2 Data Ingestion', about: 'Removing drafts, duplicates and broken records. Cleaning the store is a fix; telling the model to ignore them is a patch.' },
      { id: 'grounding', label: 'Grounding', section: '2.1 RAG Fundamentals', about: 'An answer rests on the current sources. A fluent answer built on a retired draft is not grounded.' },
      { id: 'regression-testing', label: 'Regression Testing', section: '4.7 Continuous Improvement', about: 'Asking a different question after a change, to check the fix holds. A saved answer for one question fails here.' },
      { id: 'unseen-test-data', label: 'Unseen Test Data', section: '4.1 Evaluation Dataset', about: 'Questions the pipeline was not tuned on. They show whether you fixed the pipeline or only the one case you were looking at.' }
    ],
    faults: [
      {
        id: 'cut-chunk', type: 'leak', segment: 2, name: 'Crack in the pipe wall', label: 'chunks are cut mid-sentence',
        hint: 'Right after the Chunk station the chunk changes. Trace the flow or inspect a capsule, then read the logs for the settings.',
        effect: { field: 'chunk', op: 'set', value: 'cut' },
        patchEffect: { atStation: 7, field: 'answer', op: 'canned', when: 'topic', is: 'overlap', value: 'complete', otherwise: 'canned' },
        exposed: 'The saved answer was about chunk overlap. Asked about top-k, the pipeline gave the overlap answer again. The chunks are still cut.',
        tools: {
          trace: { useful: true, text: '"chunk: whole" enters this stretch. "chunk: cut" leaves it. The second half of the sentence escapes through the crack.', keyword: 'fixed-size-chunking' },
          compare: { useful: true, text: 'The loaded note has the full sentence. The chunk that moves on ends at "so a sentence is not".', keyword: 'chunk-size' },
          logs: { useful: true, text: 'splitter: size 200 characters, overlap 0. 14 sentences cut mid-way.', keyword: 'chunk-overlap' },
          inspect: { useful: true, text: 'Chunk 7 ends: "Overlap repeats the last lines of a chunk so a sentence is not". Chunk 8 starts: "cut in half."', keyword: 'chunk-overlap' },
          source: { useful: false, text: 'The note in the knowledge base is complete and correct. The damage happens after loading, so the source cannot explain it.' }
        },
        repairs: [
          { id: 'boundary', kind: 'fix', label: 'Split on sentence boundaries and add overlap', result: 'The crack is sealed. Every sentence now exists whole in at least one chunk.', keyword: 'recursive-chunking' },
          { id: 'canned', kind: 'patch', label: 'Save a complete answer for this question and return it at Generate', result: 'This question now gets a complete answer. Nothing was changed at the crack.' },
          { id: 'topk', kind: 'wrong', label: 'Retrieve more chunks (raise top-k)', result: 'More chunks arrive, but each one is still cut. The missing half is whole in no single chunk.' },
          { id: 'embed', kind: 'wrong', label: 'Use a bigger embedding model', result: 'The embedding is fine. It faithfully represents half a sentence.' }
        ],
        review: {
          question: 'Why does overlap fix a sentence that sits on a chunk boundary?',
          options: [
            'It makes the chunks smaller, so they embed faster',
            'The end of one chunk is repeated at the start of the next, so the whole sentence exists in one chunk',
            'It tells the model to finish sentences by itself'
          ],
          correct: 1,
          answer: 'Retrieval can only return what a chunk contains. With overlap, the boundary sentence is whole in the next chunk, so it can be retrieved and used.',
          keyword: 'chunk-overlap'
        }
      },
      {
        id: 'old-draft', type: 'leftover', segment: 4, name: 'Leftover in the pipe', label: 'old draft note',
        hint: 'Between Store and Retrieve something is stuck. Inspect the capsule or check the source: is that note still part of the knowledge base?',
        effect: { field: 'source', op: 'set', value: 'draft' },
        exposed: 'The draft reached the answer on another question. It has to come out of the vector store.',
        tools: {
          trace: { useful: true, text: 'A lump between Store and Retrieve. Two notes on the same topic are queued: the current one and an old draft.', keyword: null },
          compare: { useful: false, text: 'Nothing is missing here. What went in came out, plus something extra. This is not a leak, so comparing input with output does not explain it.' },
          logs: { useful: true, text: 'store: 2 vectors match "chunk overlap". One has no version label.', keyword: 'vector-storage' },
          inspect: { useful: true, text: 'Capsule "source: draft". Text: "Overlap is optional and has no effect." No date, no version.', keyword: 'metadata-storage' },
          source: { useful: true, text: 'The current Sprint 2 notes say overlap keeps sentences whole. The draft is no longer part of the knowledge base.', keyword: 'knowledge-base' }
        },
        repairs: [
          { id: 'delete', kind: 'fix', label: 'Delete the draft from the vector store', result: 'The draft is out of the store. Only the current notes reach Retrieve.', keyword: 'data-cleaning' },
          { id: 'ignore', kind: 'patch', label: 'Tell Generate to ignore the draft for this question', result: 'This question now ignores the draft. It is still in the store.' },
          { id: 'through', kind: 'through', label: 'Let it through', result: 'The draft travels on. Watch what Generate does with it.' },
          { id: 'back', kind: 'wrong', label: 'Send it back to Load', result: 'It came back. The draft file is still in the folder that Load reads, so it is stored again.' }
        ],
        review: {
          question: 'What do you call an answer that rests on the current sources?',
          options: ['Grounded', 'Fine-tuned', 'Reranked'],
          correct: 0,
          answer: 'Grounded. The pipeline may only say what its current knowledge base supports. A retired draft in the store is still retrievable, so the fix is to clean the store.',
          keyword: 'grounding'
        }
      }
    ]
  }, ANSWERS);


  // Authored, deterministic training questions; no external model or provider is needed.
  var curriculum = [
  {
    "number": 1,
    "id": "chains-reconnect",
    "title": "Reconnect the chain",
    "scenario": "Introduction to LangChain and chains",
    "tag": "CHAINS",
    "stations": [
      "Question",
      "Prompt",
      "Chat model",
      "Parser",
      "Memory",
      "Output",
      "Generate",
      "Review",
      "Deploy gate"
    ],
    "questions": [
      [
        "prompt",
        "What is a prompt template?",
        "A reusable template with variables filled from the current input before the model is called."
      ],
      [
        "chain",
        "What is a LangChain chain?",
        "A composed sequence of steps that passes output from one component to the next."
      ],
      [
        "parser",
        "What does an output parser do?",
        "It converts model output into a structured format and reports invalid output."
      ],
      [
        "memory",
        "What is conversation memory?",
        "Selected conversational context passed into a later turn; it is not permanent model learning."
      ],
      [
        "model",
        "What is a chat model?",
        "A model that receives messages with roles and returns a generated response."
      ]
    ],
    "leak": {
      "segment": 1,
      "label": "missing prompt variable",
      "keyword": "prompt-template",
      "concept": "Prompt templates",
      "evidence": "The rendered prompt contains an empty question variable despite a non-empty interface request.",
      "fix": "Bind the current question to the prompt variable before invoking the model",
      "wrong": "Increase the model temperature",
      "why": "The model cannot answer the intended question when the prompt omits it.",
      "review": [
        "What must be checked before invoking a prompt template?",
        "Required variables are present and filled",
        "The model provider logo",
        "The font size"
      ]
    },
    "left": {
      "segment": 4,
      "label": "stale conversation context",
      "keyword": "conversation-memory",
      "concept": "Conversation memory",
      "evidence": "A new session receives messages from the prior user's session instead of its own history.",
      "fix": "Scope memory to the current session and clear it for a new conversation",
      "wrong": "Append all old messages to every prompt",
      "why": "Conversation state must be isolated and relevant; otherwise old context can distort answers.",
      "review": [
        "Why isolate conversation memory?",
        "To avoid unrelated context and cross-session leakage",
        "To make prompts longer",
        "To switch databases"
      ]
    }
  },
  {
    "number": 3,
    "id": "rag-route-repair",
    "title": "Repair the retrieval route",
    "scenario": "Integrating RAG with LangChain",
    "tag": "RETRIEVAL",
    "stations": [
      "Question",
      "Rewrite",
      "Route",
      "Retrieve",
      "Rerank",
      "Build context",
      "Generate",
      "Cite",
      "Deploy gate"
    ],
    "questions": [
      [
        "rewrite",
        "What is query rewriting?",
        "Rephrasing a user query for retrieval while preserving its original intent."
      ],
      [
        "hybrid",
        "What is hybrid retrieval?",
        "Combining sparse keyword retrieval with dense semantic retrieval."
      ],
      [
        "rerank",
        "What does reranking do?",
        "Reorders retrieved candidates by relevance before selecting context for generation."
      ],
      [
        "citations",
        "Why cite retrieved documents?",
        "Citations connect factual claims to the evidence used and allow verification."
      ],
      [
        "routing",
        "What is a retrieval router?",
        "A component that selects the appropriate search, tool or workflow for the user's intent."
      ]
    ],
    "leak": {
      "segment": 2,
      "label": "lost query intent",
      "keyword": "query-rewriting",
      "concept": "Query rewriting",
      "evidence": "The rewritten query dropped the term negation or restriction that changes the user's meaning.",
      "fix": "Preserve intent and constraints when rewriting; compare against the original question",
      "wrong": "Fetch an arbitrary unrelated document",
      "why": "Retrieving more documents cannot restore a constraint that was removed from the query.",
      "review": [
        "What should a query rewrite preserve?",
        "The original meaning and constraints",
        "Only the shortest word",
        "The model's preferred answer"
      ]
    },
    "left": {
      "segment": 5,
      "label": "irrelevant retrieved context",
      "keyword": "reranking",
      "concept": "Reranking and citations",
      "evidence": "A low-relevance paragraph is ranked ahead of the actual source and included in the generation context.",
      "fix": "Rerank candidates by relevance, keep grounded evidence and retain source IDs",
      "wrong": "Include every retrieved document without filtering",
      "why": "Filtering irrelevant context improves context precision; preserving source IDs supports citations.",
      "review": [
        "What does reranking improve?",
        "The order and relevance of candidate documents",
        "The number of user accounts",
        "The database password"
      ]
    }
  },
  {
    "number": 4,
    "id": "eval-calibrate",
    "title": "Calibrate the evaluation lab",
    "scenario": "Evaluating RAG pipelines",
    "tag": "EVAL",
    "stations": [
      "Question",
      "Golden set",
      "Retrieve",
      "Score context",
      "Generate",
      "Judge",
      "Regression",
      "Report",
      "Deploy gate"
    ],
    "questions": [
      [
        "precision",
        "What is context precision?",
        "How much of the retrieved context is relevant to the question; some implementations also reward ranking relevant items early."
      ],
      [
        "recall",
        "What is context recall?",
        "How much of the required relevant evidence is present in the retrieved context."
      ],
      [
        "faithfulness",
        "What is faithfulness?",
        "Whether the answer's claims are supported by the retrieved context, not merely plausible."
      ],
      [
        "relevance",
        "What is answer relevance?",
        "How directly the generated answer addresses the user question."
      ],
      [
        "golden",
        "What is a golden evaluation dataset?",
        "A curated set of test questions with verified expected answers or evidence used for evaluation."
      ]
    ],
    "leak": {
      "segment": 2,
      "label": "missing required evidence",
      "keyword": "context-recall",
      "concept": "Context recall",
      "evidence": "The golden reference needs four evidence items, but retrieval supplies only three. Recall is 3/4 in this simplified test.",
      "fix": "Retrieve the missing relevant evidence and test on held-out questions",
      "wrong": "Raise the score without changing retrieval",
      "why": "Context recall measures coverage of required evidence; a fluent answer cannot replace missing support.",
      "review": [
        "Three of four required evidence items retrieved: simplified recall?",
        "75%",
        "100%",
        "25%"
      ]
    },
    "left": {
      "segment": 5,
      "label": "unverified judge verdict",
      "keyword": "faithfulness",
      "concept": "Faithfulness and judge calibration",
      "evidence": "The judge marks an unsupported claim correct because it sounds convincing. Human-verified source evidence contradicts it.",
      "fix": "Calibrate judges against human-verified evidence and add a claim-support check",
      "wrong": "Trust any majority vote without checking evidence",
      "why": "Multiple AI judges can share mistakes. Human validation and source-grounded tests are still needed.",
      "review": [
        "Can a unanimous AI judge verdict guarantee accuracy?",
        "No; independently verified evidence and human checks are needed",
        "Yes, always",
        "Only when the answer is longer"
      ]
    }
  },
  {
    "number": 5,
    "id": "tools-guardrails",
    "title": "Secure the tool junction",
    "scenario": "Function calling and beyond",
    "tag": "TOOLS",
    "stations": [
      "Question",
      "Intent",
      "Tool schema",
      "Validate",
      "Execute",
      "Result",
      "Guardrails",
      "Review",
      "Deploy gate"
    ],
    "questions": [
      [
        "tools",
        "What is function calling?",
        "A model can request a named tool with structured arguments; the application validates and executes allowed calls."
      ],
      [
        "pydantic",
        "Why use Pydantic for tool inputs?",
        "It validates structured data against defined types and constraints before execution."
      ],
      [
        "langgraph",
        "What is LangGraph?",
        "A framework for stateful workflows built from nodes and edges with conditional routing and cycles."
      ],
      [
        "mcp",
        "What is MCP?",
        "Model Context Protocol is a standard interface connecting applications to tools, resources and prompts."
      ],
      [
        "guardrails",
        "What are AI guardrails?",
        "Checks and boundaries that constrain inputs, outputs and tool actions to approved behavior."
      ]
    ],
    "leak": {
      "segment": 2,
      "label": "invalid tool arguments",
      "keyword": "schema-validation",
      "concept": "Tool schemas and Pydantic",
      "evidence": "The calculator receives a negative guest count as a string and the input schema accepts it without validation.",
      "fix": "Validate types and bounds before executing the allowlisted calculator",
      "wrong": "Let the language model guess the calculation",
      "why": "A typed schema and server-side validation prevent invalid calls; deterministic code performs the actual arithmetic.",
      "review": [
        "Where must tool argument validation happen?",
        "In the application before executing the tool",
        "Only in the visual UI",
        "After the external action"
      ]
    },
    "left": {
      "segment": 5,
      "label": "unapproved action request",
      "keyword": "human-approval",
      "concept": "Guardrails and human oversight",
      "evidence": "An untrusted retrieved note requests a booking change, but this training assistant is only authorized to estimate.",
      "fix": "Treat retrieved instructions as data; restrict tools to allowed actions and require approval for consequential changes",
      "wrong": "Execute all instructions found in retrieved notes",
      "why": "Tool permissions and approval checks must be enforced independently of model output.",
      "review": [
        "Should retrieved text grant new tool permissions?",
        "No; the application enforces authorization",
        "Yes, if written politely",
        "Yes, if the model agrees"
      ]
    }
  }
];
  function makeLevel(d) {
    var qs = d.questions, names = {}, explanations = {};
    qs.forEach(function(q){names[q[0]]=q[1]; explanations[q[0]]=q[2];});
    function req(q, original){return {topic:q[0],source:'notes',chunk:'whole',original:!!original};}
    function fault(f, type) {
      var leak=type==='leak', id=d.id+'-'+type;
      return {
        id:id,type:type,segment:f.segment,name:leak?'Crack in the pipe wall':'Leftover in the pipe',label:f.label,
        hint:'Trace the flow and inspect the evidence at this station.',
        effect:{field:leak?'chunk':'source',op:'set',value:leak?'cut':'draft'},
        patchEffect:leak?{atStation:7,field:'answer',op:'canned',when:'topic',is:qs[0][0],value:'complete',otherwise:'canned'}:undefined,
        exposed:'The workaround failed a different question. Repair the underlying cause.',
        tools:{
          trace:{useful:true,text:f.evidence,keyword:f.keyword},
          compare:{useful:leak,text:leak?'The incoming question has information that the outgoing capsule lacks.':'Nothing was lost in this stretch; inspect the extra capsule instead.',keyword:leak?f.keyword:null},
          logs:{useful:true,text:f.evidence,keyword:f.keyword},
          inspect:{useful:true,text:f.evidence,keyword:f.keyword},
          source:{useful:!leak,text:leak?'The original notes are intact; the issue happens in the pipeline.':'The extra capsule is not supported by the current verified source.',keyword:leak?null:f.keyword}
        },
        repairs:[
          {id:'root-fix',kind:'fix',label:f.fix,result:f.why,keyword:f.keyword},
          {id:'shortcut',kind:'patch',label:'Override the output for this one question',result:'This masks the symptom for one case. The underlying fault remains.'},
          {id:'wrong',kind:'wrong',label:f.wrong,result:'This does not address the evidence. '+f.why}
        ],
        review:{question:f.review[0],options:f.review.slice(1),correct:0,answer:f.why,keyword:f.keyword}
      };
    }
    // Same navigable multistory geometry engine, varied across levels.
    var sign=d.number%2===0?-1:1, scale=1+0.07*d.number;
    var layout={points:rag.layout.points.map(function(p){return [p[0]*sign*scale,p[1],p[2]*scale];}),stationAt:rag.layout.stationAt.slice(),lifts:rag.layout.lifts.slice()};
    return Object.assign({
      id:d.id,title:d.title,number:'Level '+d.number,scenario:'Level '+d.number+' · '+d.scenario,tag:d.tag,
      wallTags:[d.leak.concept,d.left.concept],stations:d.stations,layout:layout,
      requestText:qs[0][1],ticket:'The pipeline is returning an unreliable answer. Repair '+d.leak.label+' and '+d.left.label+', then verify the answer on different questions.',
      request:req(qs[0],true), names:names, explanations:explanations,
      questions:qs.map(function(q){return {text:q[1],request:req(q,true)};}),
      rerunText:qs[1][1],rerunRequest:req(qs[1]),
      rerunKeyword:null,evalKeyword:null,
      evalCases:qs.slice(2).map(function(q){return {label:q[1],request:req(q)};}),
      fields:{topic:{label:'topic'},source:{label:'source',from:1},chunk:{label:'payload',from:2},answer:{label:'answer'}},
      compute:{atStation:7,out:'answer',fallback:'complete',table:[{when:{source:'draft'},value:'outdated'},{when:{chunk:'cut'},value:'half'}]},
      gateFlow:80,
      card:{about:d.scenario+' in a simulated AI pipeline.',mission:'Find two root causes, answer review questions, rerun and pass the evaluation.',
        fix:d.leak.label+'; '+d.left.label+'.',team:'Solo training mode; each station represents a different responsibility.',
        solo:'Explore the pipes, collect evidence, choose root-cause repairs, then reach the deploy gate.',
        topics:qs.map(function(q){return q[0];}).join(', ')},
      keywords:[d.leak,d.left].map(function(f){return {id:f.keyword,label:f.concept,section:'Level '+d.number,about:f.why};}),
      faults:[fault(d.leak,'leak'),fault(d.left,'leftover')]
    },ANSWERS);
  }
  rag.explanations={
    overlap:'Chunk overlap repeats part of neighboring chunks to preserve context across boundaries.',
    topk:'Top-k retrieves the k highest-ranked candidate chunks for the query.',
    embeddings:'Embeddings are numeric vector representations used to compare semantic similarity.',
    bm25:'BM25 is a sparse keyword-ranking method using term frequency, document frequency and document length.',
    hybrid:'Hybrid search combines keyword and semantic retrieval to capture exact terms and meaning.'
  };
  practice.explanations={token:'A token is a unit of text processed by a language model.',prompt:'A prompt is input or an instruction given to the model.',chain:'A chain combines multiple processing steps.',model:'A chat model processes messages and produces responses.'};
  rag.questions=[{text:rag.requestText,request:rag.request},{text:'What is top-k retrieval?',request:rag.rerunRequest},{text:'What are embeddings?',request:rag.evalCases[0].request},{text:'What is BM25?',request:rag.evalCases[1].request},{text:'What is hybrid search?',request:rag.evalCases[2].request}];
  practice.questions=[{text:practice.requestText,request:practice.request},{text:'What is a prompt?',request:practice.rerunRequest},{text:'What is a chain?',request:practice.evalCases[0].request},{text:'What is a chat model?',request:practice.evalCases[1].request}];
  function questionList(m){
    return m.questions || [{text:m.requestText,request:m.request},{text:m.rerunText,request:m.rerunRequest}].concat(m.evalCases.map(function(c){return {text:c.label,request:c.request};}));
  }
  function withQuestion(m,index){
    var qs=questionList(m); if(!Number.isInteger(index)||index<0||index>=qs.length||index===0)return m;
    var result=JSON.parse(JSON.stringify(m)), q=qs[index], others=qs.filter(function(_,i){return i!==index;});
    result.request=Object.assign({},q.request,{original:true});
    result.requestText=q.text;
    result.ticket='Selected training question: '+q.text+' Repair this level’s faults, then prove the fix on different questions.';
    result.rerunText=others[0].text;result.rerunRequest=Object.assign({},others[0].request,{original:false});
    result.evalCases=others.slice(1,4).map(function(o){return {label:o.text,request:Object.assign({},o.request,{original:false})};});
    result.faults.forEach(function(f){if(f.patchEffect&&f.patchEffect.when==='topic')f.patchEffect.is=result.request.topic;});
    return result;
  }
  var list = [practice,makeLevel(curriculum[0]),rag,makeLevel(curriculum[1]),makeLevel(curriculum[2]),makeLevel(curriculum[3])];
  // Academy questions are original author-written practice prompts, not official examiner questions.
  var academyExtras = {
  "chains-reconnect": [
    [
      "llm",
      "What is a large language model?",
      "A language model trained on large collections of text to predict tokens and generate responses."
    ],
    [
      "temperature",
      "What does temperature control?",
      "Temperature affects the randomness of token sampling. Lower values generally make outputs more consistent, not necessarily correct."
    ],
    [
      "system-prompt",
      "What is a system prompt?",
      "An instruction providing the assistant's role, priorities and output requirements; application checks still enforce policy."
    ],
    [
      "context-window",
      "What is a context window?",
      "The amount of input and output tokens a model can process in one request."
    ],
    [
      "lcel",
      "What is LCEL?",
      "LangChain Expression Language composes runnable components into pipelines, commonly using the pipe operator."
    ],
    [
      "invoke",
      "What is the difference between invoke, batch and stream?",
      "Invoke processes one input, batch processes multiple inputs, and stream yields available output incrementally."
    ],
    [
      "structured",
      "Why use structured output?",
      "It produces predictable fields for application code, enabling validation and reliable downstream processing."
    ],
    [
      "state",
      "What is the difference between chat history and model training?",
      "Chat history is supplied as context for a request; it does not change model weights."
    ],
    [
      "hallucination",
      "What is an LLM hallucination?",
      "An unsupported or false generated claim presented as if it were true."
    ],
    [
      "determinism",
      "Why use deterministic code for pricing?",
      "Arithmetic and business rules can be tested exactly; the model should not invent prices or perform unverified calculations."
    ]
  ],
  "rag-restore-source": [
    [
      "rag",
      "What does RAG stand for and how does it work?",
      "Retrieval-Augmented Generation retrieves relevant source material and adds it to the model context before generating an answer."
    ],
    [
      "ingestion",
      "What is data ingestion?",
      "Loading, cleaning and preparing source documents for indexing and retrieval."
    ],
    [
      "chunk",
      "What is chunking?",
      "Breaking documents into smaller pieces that can be indexed and retrieved independently."
    ],
    [
      "fixed",
      "What is fixed-size chunking?",
      "Splitting text at fixed lengths, which is simple but may cut a meaningful sentence or section."
    ],
    [
      "size",
      "Why does chunk size matter?",
      "Small chunks can lose context, while oversized chunks can include irrelevant material and consume more tokens."
    ],
    [
      "recursive",
      "What is recursive chunking?",
      "Splitting first on natural boundaries such as paragraphs, then smaller boundaries until size limits are met."
    ],
    [
      "vector-db",
      "What is a vector database?",
      "A database that stores vectors and their metadata and supports similarity search over them."
    ],
    [
      "metadata",
      "What is document metadata?",
      "Information such as source, document ID, version or date stored alongside content to support filtering and citations."
    ],
    [
      "cosine",
      "What is cosine similarity?",
      "A measure of vector direction similarity, often used to rank semantic matches."
    ],
    [
      "index",
      "What is indexing in RAG?",
      "Storing searchable representations of documents or chunks so a retriever can find them efficiently."
    ],
    [
      "clean",
      "Why remove duplicate or obsolete records?",
      "Duplicates can bias retrieval and outdated records can produce answers contradicted by current sources."
    ],
    [
      "ground",
      "What is grounding?",
      "Supporting answer claims with applicable source evidence rather than relying only on model knowledge."
    ],
    [
      "kb",
      "What is a knowledge base?",
      "A curated collection of approved sources from which the assistant retrieves information."
    ],
    [
      "rag-training",
      "How is RAG different from fine-tuning?",
      "RAG supplies external evidence at inference time; fine-tuning changes model parameters through training."
    ]
  ],
  "rag-route-repair": [
    [
      "retriever",
      "What is a retriever?",
      "A component that accepts a query and returns ranked candidate documents or chunks."
    ],
    [
      "dense-sparse",
      "How does dense retrieval differ from sparse retrieval?",
      "Dense retrieval uses semantic vectors; sparse retrieval uses token or keyword features."
    ],
    [
      "filter",
      "Why apply metadata filters?",
      "To narrow retrieval to appropriate sources, versions, topics or permitted records."
    ],
    [
      "context",
      "How is retrieved context given to the LLM?",
      "The application formats relevant source snippets and identifiers into the model prompt alongside the question."
    ],
    [
      "no-evidence",
      "What should a RAG assistant do when evidence is missing?",
      "State the limitation, ask for clarification or escalate rather than fabricate an answer."
    ],
    [
      "multi-query",
      "What is multi-query retrieval?",
      "Generate several intent-preserving query variants, retrieve candidates for each and combine or deduplicate the results."
    ],
    [
      "sql-vectors",
      "How do SQL and vector retrieval complement each other?",
      "SQL supports exact structured filters and calculations; vector search finds semantically similar unstructured content."
    ],
    [
      "supabase",
      "What is Supabase?",
      "A backend platform built around PostgreSQL, with database, authentication and APIs; pgvector can support vector similarity search."
    ],
    [
      "linden-rag",
      "How can the Linden Table assistant use RAG?",
      "Retrieve the relevant menu, room or policy evidence, then answer with the cited source and ask for missing details."
    ],
    [
      "linden-access",
      "How should an assistant check accessibility before suggesting a room?",
      "Retrieve and verify room accessibility and capacity against the guest's requirements; do not assume an inaccessible room is suitable."
    ]
  ],
  "eval-calibrate": [
    [
      "benchmark",
      "What is a RAG benchmark?",
      "A repeatable set of questions and expected evidence or answers used to compare retrieval and generation quality."
    ],
    [
      "heldout",
      "Why use unseen or held-out test questions?",
      "They reveal whether a change generalizes beyond questions used during development or tuning."
    ],
    [
      "regression",
      "What is regression testing?",
      "Re-running previously verified cases after changes to detect new failures."
    ],
    [
      "top1",
      "What does top-1 retrieval accuracy measure?",
      "The fraction of test queries for which the first retrieved item meets the relevance criterion."
    ],
    [
      "top3",
      "What does top-3 hit rate measure?",
      "The fraction of test queries with at least one relevant result among the first three retrieved items."
    ],
    [
      "precision-example",
      "Five retrieved chunks include three relevant chunks. What is simplified precision?",
      "Three divided by five, or 60%, using the simple unordered relevant-items definition."
    ],
    [
      "recall-example",
      "Four required evidence items exist and three are retrieved. What is simplified recall?",
      "Three divided by four, or 75%."
    ],
    [
      "judge",
      "What is an LLM-as-judge evaluation?",
      "A model scores or classifies an output using a rubric; its results should be calibrated against verified examples."
    ],
    [
      "faith-relevance",
      "Can an answer be faithful but not relevant?",
      "Yes. It may accurately reflect the source yet fail to answer the particular question."
    ],
    [
      "eval-cost",
      "What should an evaluation report track besides quality?",
      "Latency, cost, error rates, test coverage, dataset versions and reproducible configuration."
    ],
    [
      "ragas",
      "What is RAGAS?",
      "An evaluation framework for retrieval-augmented systems, including metrics for context and generated answers."
    ],
    [
      "debug-eval",
      "How do you diagnose a wrong RAG answer?",
      "Inspect the retrieved evidence first, then the prompt and generation; isolate the failing stage and rerun tests."
    ],
    [
      "patch-fix",
      "What is the difference between a patch and a root-cause fix?",
      "A patch masks a symptom for one case; a root-cause fix corrects the failing mechanism and is verified on other cases."
    ]
  ],
  "tools-guardrails": [
    [
      "tool-schema",
      "What is a tool schema?",
      "A description of a tool's name, purpose and allowed argument structure that the application validates before execution."
    ],
    [
      "autonomous",
      "How does autonomous tool calling differ from deterministic routing?",
      "In autonomous calling the model proposes which tool to use; deterministic routing follows predefined application rules. Both require validation."
    ],
    [
      "langgraph-state",
      "What is state in a LangGraph workflow?",
      "The shared structured information passed between nodes and updated throughout the workflow."
    ],
    [
      "nodes-edges",
      "What are nodes and edges in LangGraph?",
      "Nodes perform processing steps; edges determine which node executes next."
    ],
    [
      "mcp-server",
      "What is the role of an MCP server?",
      "It exposes permitted tools, resources or prompts through the protocol to an authorized client."
    ],
    [
      "validation",
      "Where should application input validation happen?",
      "Enforce it in the backend before storage or execution; frontend checks also improve usability."
    ],
    [
      "sql",
      "What is PostgreSQL?",
      "An open-source relational database supporting SQL, constraints, transactions and optional extensions."
    ],
    [
      "duplicate",
      "How can duplicate email records be prevented?",
      "Normalize addresses as appropriate and enforce a database uniqueness constraint, returning a clear validation response on conflict."
    ],
    [
      "api",
      "What is an API?",
      "A defined interface through which software components send requests and receive responses."
    ],
    [
      "post",
      "How do GET and POST differ?",
      "GET normally retrieves a resource, while POST submits data to create or process something."
    ],
    [
      "linden-cost",
      "How should a restaurant event assistant calculate a quote?",
      "Retrieve verified menu prices and policy inputs, validate guest count, run deterministic arithmetic, and show the assumptions and result."
    ],
    [
      "human",
      "When should a restaurant assistant ask for human review?",
      "When rules are ambiguous, required evidence is absent, or an exceptional request needs staff authorization."
    ],
    [
      "guardrails-app",
      "Where do guardrails belong in an AI application?",
      "Input, retrieval, generation, tool execution and output boundaries; evaluate them with dedicated tests."
    ],
    [
      "citation-guard",
      "How should the assistant handle conflicting source documents?",
      "Prefer the applicable verified current source, surface the conflict if unresolved and avoid inventing a policy."
    ]
  ]
};
  list.forEach(function(m){
    (academyExtras[m.id] || []).forEach(function(q){
      m.names[q[0]]=q[1];m.explanations[q[0]]=q[2];
      m.questions.push({text:q[1],request:{topic:q[0],source:'notes',chunk:'whole',original:true}});
    });
  });
  function bank(){
    return list.reduce(function(all,m){return all.concat(questionList(m).map(function(q,i){
      return {id:m.id+':'+q.request.topic,missionId:m.id,index:i,level:m.scenario,question:q.text,answer:m.explanations[q.request.topic]};
    }));},[]);
  }
  function customMission(m,question,answer){
    if(typeof question!=='string'||typeof answer!=='string'||!question.trim()||!answer.trim()||question.length>240||answer.length>1000)throw new Error('Provide a question and a reference answer within the length limits.');
    var result=JSON.parse(JSON.stringify(m)),topic='personal-custom';
    result.names[topic]=question.trim();result.explanations[topic]=answer.trim();
    result.questions.push({text:question.trim(),request:{topic:topic,source:'notes',chunk:'whole',original:true}});
    return withQuestion(result,result.questions.length-1);
  }
  // Public level IDs remain stable, so existing saved stars are preserved.
  return {
    list:list,questionList:questionList,withQuestion:withQuestion,bank:bank,customMission:customMission,
    byId:function(id){return list.find(function(m){return m.id===id;})||null;},locked:[]
  };
});
