import {test} from 'node:test';
import assert from 'node:assert/strict';
import match from '../src/data/match.json' with {type:'json'};
import {featuredMoment, impact, overDetail} from '../src/engine/momentGuide.ts';
import {momentsAt} from '../src/engine/match.ts';

test('opening featured over explains its actual rate change and boundary count',()=>{
  const moment = featuredMoment(match,momentsAt(match,8))!;
  assert.equal(moment.cursor,8);
  assert.match(impact(match,moment),/9 runs per over.*needed 6/);
  assert.match(overDetail(match,8),/4 boundaries and lost 0 wickets/);
});
test('featured selection respects rewind, wickets and the closing result',()=>{
  assert.equal(featuredMoment(match,[]),undefined);
  for(let cursor=1;cursor<=match.deliveries.length;cursor++){
    const found=featuredMoment(match,momentsAt(match,cursor));
    assert.ok(!found || found.cursor<=cursor);
  }
  assert.equal(featuredMoment(match,momentsAt(match,15))?.kind,'wicket');
  assert.equal(featuredMoment(match,momentsAt(match,39))?.kind,'finish');
});
