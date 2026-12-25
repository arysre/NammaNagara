import { contextualQuery, queryTerms, rankHybrid, retrievalNotice } from './retrieval.ts'
function assert(v: unknown) { if (!v) throw Error('assertion failed') }
Deno.test('hybrid: broad locality, issue, translated query, context, deduplication and empty results', () => {
 const r = { id:'fixture', title:'Storm damage', description:'Heavy storm in Exampleville', category_id:'roads', status:'open', similarity:0.9 }
 assert(rankHybrid('Is there any report regarding Exampleville?', [], [r]).length === 1)
 assert(rankHybrid('storm Exampleville', [], [r]).length === 1)
 assert(rankHybrid('reports Otherplace', [], [r]).length === 0)
 assert(rankHybrid('unrelated', [], []).length === 0)
 assert(rankHybrid('Exampleville', [r], [r]).length === 1)
 const follow = contextualQuery('what is its status?', ['storm Exampleville'])
 // Generic status questions inherit location; standalone questions do not.
 assert(contextualQuery('what is the status?', ['Exampleville']).includes('Exampleville'))
 assert(contextualQuery('reports Otherplace', ['Exampleville']) === 'reports Otherplace')
 assert(queryTerms('Exampleville').includes('exampleville'))
 // Multilingual translation output enters the same lexical retrieval path.
 assert(rankHybrid('storm in Exampleville', [], [r]).length === 1)
 assert(queryTerms('\u0c95\u0cca\u0cb0\u0cae\u0c82\u0c97\u0cb2').length > 0)
 assert(retrievalNotice(1,0).includes('none are eligible'))
 assert(retrievalNotice(0,0).includes('not proof'))
})
