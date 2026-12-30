import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultWidgetCollapsed,birthAdjustmentWidgets} from '../src/widgets.js';
test('birth time research starts compact without suppressing a direct deep link',()=>{
 assert.deepEqual(birthAdjustmentWidgets,['birth-time-dial','event-calibration','family-check']);
 for(const id of birthAdjustmentWidgets){
  assert.equal(defaultWidgetCollapsed(id,''),true);
  assert.equal(defaultWidgetCollapsed(id,'#'+id),false);
 }
 assert.equal(defaultWidgetCollapsed('kundali-output',''),false);
 assert.equal(defaultWidgetCollapsed('profile-section',''),false);
 assert.equal(defaultWidgetCollapsed('blind-replay',''),true);
});
