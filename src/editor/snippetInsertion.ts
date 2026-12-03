import {javascriptLanguage} from '@codemirror/lang-javascript';
import type {EditorState} from '@codemirror/state';
import type {SyntaxNode} from '@lezer/common';
export interface SnippetChange {from:number;insert:string}
const executableChildren=(node:SyntaxNode)=>{const result:SyntaxNode[]=[];for(let child=node.firstChild;child;child=child.nextSibling)if(!['LineComment','BlockComment'].includes(child.name))result.push(child);return result;};
/** Returns null when a separate project is safer. Parsing never evaluates music. */
export function snippetInsertion(state:EditorState,text:string):SnippetChange|null {
 const source=state.doc.toString(),snippet=text.trim();
 const tree=javascriptLanguage.parser.parse(source);
 let broken=false;tree.iterate({enter(node){if(node.type.isError)broken=true;}});if(broken)return null;
 const head=state.selection.main.head,line=state.doc.lineAt(head);
 if(snippet.startsWith('.')) {
  // Chain before a trailing comma/comment, never after punctuation in stack args.
  let end=-1;
  tree.iterate({from:line.from,to:line.to,enter(node){
   if(node.name==='CallExpression' && node.to<=line.to && node.to>=line.from && /^\s*,?\s*(?:\/\/.*)?$/.test(source.slice(node.to,line.to)))end=Math.max(end,node.to);
  }});
  return end<0?null:{from:end,insert:snippet};
 }
 const snippetTree=javascriptLanguage.parser.parse(text),parts=executableChildren(snippetTree.topNode);
 // Full examples (tempo + layers etc.) are complete programs, not insertions.
 if(parts.length!==1)return null;
 let invalid=false;snippetTree.iterate({enter(node){if(node.type.isError)invalid=true;}});if(invalid)return null;
 const roots=executableChildren(tree.topNode);
 const clock=/^set(?:cpm|cps|bpm)\s*\(/;
 if(roots.some(node=>node.name==='ExpressionStatement' && !clock.test(source.slice(node.from,node.to))))return null;
 // Mixing bare returned patterns and $: layers can silently discard one in Strudel.
 if(roots.length && parts[0].name!=='LabeledStatement' && !clock.test(snippet))return null;
 // Top-level comments also define boundaries: inserting into a block comment
 // would silently comment out the new music rather than add a playable layer.
 let outer:SyntaxNode|null=null;
 for(let node=tree.topNode.firstChild;node;node=node.nextSibling)if(node.from<=head&&head<=node.to){outer=node;break;}
 const from=outer?state.doc.lineAt(outer.to).to:line.to;
 return {from,insert:`${state.doc.lineAt(from).text.trim()?'\n':''}${text}${from<source.length?'\n':''}`};
}
