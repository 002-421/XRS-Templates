'use strict';
// Reproduce only the public data delta from Desktop d3c4aa3's prepared
// request. Pin both output hashes before the isolated GitHub upload.
const assert=require('node:assert/strict');
const path=require('node:path');
const fixture=path.resolve(process.env.XRS_ACCEPTANCE_PRIVATE,'reviewed/scripts/lib');
const p=require(path.join(fixture,'template-protocol.cjs'));
const c=require(path.join(fixture,'simple-catalog.cjs'));
const {fetchBytes}=require(path.join(fixture,'template-transport.cjs'));
const {buildArtifacts}=require(path.join(fixture,'catalog-artifacts.cjs'));
const {publishSynthetic}=require(path.join(fixture,'real-catalog-acceptance.cjs'));
const {createGitHub}=require(path.join(fixture,'github-direct.cjs'));
const stable='https://github.com/'+c.REPOSITORY+'/releases/latest/download/catalog-manifest.json';
const read=url=>fetchBytes(url,p.LIMITS.archive,{allowedPrefixes:['https://github.com/'+c.REPOSITORY+'/releases/']});
async function checkStable(){
 const bytes=await read(stable);
 assert.equal(p.sha256(bytes),'c3a0a9297dd3280f054e13542d34f36d1da450b405ee9b16bd9e82d13499d174');
 const m=c.manifest(bytes);assert.equal(m.catalogVersion,'1.0.11');return m;
}
async function run(){
 const m=await checkStable(),bytes=await read(m.archive.url);
 assert.equal(p.sha256(bytes),m.archive.sha256);
 const {templates}=p.parse(p.unzip(bytes,{catalog:true})['catalog.json'],p.LIMITS.archive);
 assert.equal(c.contentHash(templates),m.contentSha256);
 const t=templates.find(t=>t.id==='spine-shop'),before=structuredClone(t);
 assert.equal(t.templateVersion,'0.0.3');t.templateVersion='0.0.4';
 const body=t.doc.content[1].content;
 body.splice(42,0,...body.splice(0,1));
 body.push({type:'paragraph',content:[{type:'text',text:'XRS 055 SYNTHETIC 0,00',marks:[{type:'textStyle',attrs:{backgroundColor:'#ffff00'}}]}]});
 t.doc.content[2].content.push({type:'paragraph',content:[{type:'text',text:'XRS 055 SYNTHETIC CONCLUSION'}]});
 const protocol=require('../scripts/lib/template-protocol.cjs'),baseline=require('../baseline.json');
 protocol.validateTemplate(t,baseline);protocol.continuity(before,t);
 const request={id:'00000000-0000-4000-8000-000000000055',catalogVersion:'0.5.5',sequence:1,previousVersion:'0.0.0',previousManifestSha256:null,createdAt:'2026-12-14T00:00:00.000Z',
  contentSha256:c.contentHash(templates),templates,summaries:{'spine-shop':'SYNTHETIC TEST ONLY XRS 0.5.5'}};
 const {archive,raw}=buildArtifacts(request,null,baseline);
 assert.equal(p.sha256(archive),'de3b908916b891a755a8f1d08a7872d23bc0f78a940dcec6bd8aeeea0d10901c');
 assert.equal(p.sha256(raw),'70884a0fac860617422f18d66c6de2165e4d195dd7bb3684edb9313107a0c5e3');
 if(process.argv[2]==='--verify-only')return console.log('Verified isolated Desktop 0.5.5 inputs');
 assert.equal(process.env.GITHUB_REPOSITORY,c.REPOSITORY);
 assert.equal(process.env.GITHUB_REF,'refs/heads/feat/unified-core-031');
 const receipt=await publishSynthetic({transport:createGitHub()},request,baseline);
 assert.equal(receipt.manifestSha256,p.sha256(raw));assert.equal(receipt.archiveSha256,p.sha256(archive));
 await checkStable();console.log(JSON.stringify(receipt));
}
run().catch(e=>{console.error(e.code||e.name,e.httpStatus||'');process.exitCode=1;});
