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

  var list = [practice, rag];
  return {
    list: list,
    byId: function (id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; },
    locked: [
      { title: 'Introduction to LangChain and chains', scenario: 'Level 1', note: 'Prompts, chains, output parsers, memory. Not built yet.' },
      { title: 'Integrating RAG with LangChain', scenario: 'Level 3', note: 'Query rewriting, routing, reranking, citations. Not built yet.' },
      { title: 'Evaluating RAG pipelines', scenario: 'Level 4', note: 'Golden datasets, precision and recall, faithfulness. Not built yet.' },
      { title: 'Function calling and beyond', scenario: 'Level 5', note: 'Tool schemas, arguments, MCP, agents, guardrails. Not built yet.' }
    ]
  };
});
