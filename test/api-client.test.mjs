import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fetchJSON} from '../lib/api-client.mjs';
const fetcher=response=>async()=>response;
test('Empty or HTML 401 responses explain sign-in instead of throwing a JSON parser error',async()=>{for(const body of [null,'<html>Sign in</html>',JSON.stringify({error:'expired'})])await assert.rejects(fetchJSON('/api/search',{},fetcher(new Response(body,{status:401}))),e=>e.message==='Pro tuto akci se přihlaste.');});
test('Empty and HTML proxy errors preserve the HTTP status without exposing the response body',async()=>{for(const body of [null,'<html>internal private diagnostic</html>'])await assert.rejects(fetchJSON('/api/records',{},fetcher(new Response(body,{status:502}))),e=>e.message.includes('HTTP 502')&&!e.message.includes('private'));});
test('JSON errors and successful arrays keep their useful content',async()=>{await assert.rejects(fetchJSON('/api',{},fetcher(Response.json({error:'Zkontrolujte údaje.'},{status:400}))),{message:'Zkontrolujte údaje.'});assert.deepEqual(await fetchJSON('/api/search',{},fetcher(Response.json([{name:'Praha'}]))),[{name:'Praha'}]);});
test('Invalid success data is explained and intentional 204 remains valid',async()=>{await assert.rejects(fetchJSON('/api',{},fetcher(new Response(''))),{message:'Server vrátil neplatnou odpověď. Obnovte stránku a zkuste to znovu.'});assert.equal(await fetchJSON('/api',{},fetcher(new Response(null,{status:204}))),null);});
