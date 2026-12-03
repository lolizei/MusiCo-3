import test from 'node:test';import assert from 'node:assert/strict';import {EditorState,EditorSelection} from '@codemirror/state';import {javascriptLanguage} from '@codemirror/lang-javascript';
import {snippetInsertion} from '../../src/editor/snippetInsertion';import {snippets} from '../../src/tutorials/genres/brazilian-phonk';
const state=(doc:string,head:number)=>EditorState.create({doc,selection:EditorSelection.cursor(head)});
const valid=(doc:string)=>{let errors=0;javascriptLanguage.parser.parse(doc).iterate({enter(n){if(n.type.isError)errors++;}});assert.equal(errors,0,doc);};
test('full phonk example cannot be inserted into stack arguments or overwrite an existing song',()=>{
 const doc='stack(\n s("sine"),\n note("c2").s("triangle"),\n)';
 assert.equal(snippetInsertion(state(doc,doc.indexOf('note')),snippets[0].code),null);assert.equal(snippetInsertion(state('',0),snippets[0].code),null);valid(snippets[0].code);
 const broken=doc.replace('note("c2")',snippets[0].code+'\nnote("c2")');let fails=false;javascriptLanguage.parser.parse(broken).iterate({enter(n){if(n.type.isError)fails=true;}});assert.equal(fails,true);
});
test('effect inserts before trailing comma/comment and remains a valid stack',()=>{
 const doc='stack(\n s("sine"), // kick\n note("c2").s("triangle").gain(.1),\n)';for(const token of ['s("sine")','gain(.1)']) {const s=state(doc,doc.indexOf(token));const plan=snippetInsertion(s,'.room(.5)');assert.ok(plan);const result=s.update({changes:plan}).state.doc.toString();valid(result);assert.ok(result.includes(token+'.room(.5),'));}
 assert.equal(snippetInsertion(state('// comment',5),'.gain(.1)'),null);
});
test('layers insert after the entire labeled expression; bare patterns and broken code are isolated',()=>{
 const doc='$: stack(\n s("sine"),\n s("triangle")\n)\n';const s=state(doc,doc.indexOf('s("sine")'));const plan=snippetInsertion(s,'$: s("square")');assert.ok(plan);const result=s.update({changes:plan}).state.doc.toString();assert.ok(result.indexOf('$: s("square")')>result.indexOf('\n)'));valid(result);
 assert.equal(snippetInsertion(state('stack(s("sine"))',8),'$: s("square")'),null);assert.equal(snippetInsertion(state('stack(',4),'$: s("square")'),null);
 assert.equal(snippetInsertion(state('stack(s("sine"))',8),'setcpm(140/4)'),null);
 assert.equal(snippetInsertion(state('$: s("sine")',7),'note("c3").s("triangle")'),null);
});

test('inserting while the caret is in a multiline comment places music after the comment',()=>{
 const doc='/*\n my notes\n*/\n';const s=state(doc,doc.indexOf('notes'));const plan=snippetInsertion(s,'$: s("sine")');assert.ok(plan);const result=s.update({changes:plan}).state.doc.toString();assert.ok(result.indexOf('$:')>result.indexOf('*/'));valid(result);
 const root=javascriptLanguage.parser.parse(result).topNode;assert.equal(root.lastChild?.name,'LabeledStatement');
});
