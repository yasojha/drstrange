import test from 'node:test';
import assert from 'node:assert/strict';
import {readLastChart,writeLastChart,workspaceCard,workspaceDestination} from '../src/workspace-view.js';
const storage=()=>{const values=new Map();return {getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};};
test('guest chart is restored only with valid required values, or unknown time',()=>{
 const s=storage();assert.equal(readLastChart(s),null);
 const record={kind:'guest',birth:{date:'1996-09-19',time:'12:40'},forecastStart:'2027-01-01'};
 writeLastChart(s,record);assert.deepEqual(readLastChart(s),record);
 writeLastChart(s,{kind:'guest',birth:{date:'1996-09-19',unknownTime:true}});assert.equal(readLastChart(s).birth.unknownTime,true);
 writeLastChart(s,{kind:'guest',birth:{date:'1996-09-19'}});assert.equal(readLastChart(s),null);
});
test('only an ID is needed for a saved profile; clearing and blocked storage are safe',()=>{
 const s=storage();writeLastChart(s,{kind:'profile',id:'saved-id'});assert.deepEqual(readLastChart(s),{kind:'profile',id:'saved-id'});
 writeLastChart(s,null);assert.equal(readLastChart(s),null);
 assert.equal(readLastChart(undefined),null);writeLastChart(undefined,{kind:'profile',id:'id'});
});

test('overview keeps the three old deep links in the same workspace card',()=>{
 for(const id of ['unified-headlines','life-section','insight-dashboard','workspace-overview'])assert.equal(workspaceCard(id),'workspace-overview');
 assert.equal(workspaceCard(workspaceDestination('life-chart-panel')),'workspace-overview');
 assert.equal(workspaceCard('kundali-output'),'kundali-output');
});
