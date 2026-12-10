import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultSettings,normalizeSettings,settingsRow} from '../lib/settings';
import {rankPostsForUser,type RankablePost} from '../lib/feedAlgorithm';

test('configurações aceitam só valores conhecidos e voltam ao padrão no resto',()=>{
  assert.deepEqual(normalizeSettings(null),defaultSettings);
  const value=normalizeSettings({is_private:true,reply_policy:'hacker',interests:['music','x','music','books'],ai_tone:'critico',notify_like:'nao'});
  assert.equal(value.isPrivate,true);assert.equal(value.replyPolicy,'everyone');
  assert.deepEqual(value.interests,['music','books']);assert.equal(value.aiTone,'critico');assert.equal(value.notifyLike,true);
});
test('linha do banco e user_metadata descrevem a mesma configuração',()=>{
  const settings={...defaultSettings,isPrivate:true,replyPolicy:'following' as const,interests:['games' as const],stageEffects:false};
  const row=settingsRow('u1',settings);
  assert.equal(row.user_id,'u1');assert.equal(row.reply_policy,'following');assert.equal(row.stage_effects,false);
  assert.deepEqual(normalizeSettings(row),settings);assert.deepEqual(normalizeSettings(settings),settings);
});
test('interesses declarados puxam posts do tema para cima no Para você',()=>{
  const base={author_name:'A',created_at:'2026-12-10T10:00:00Z',likesCount:0,repostsCount:0,commentsCount:0};
  const posts=[{...base,id:'a',author_id:'1',content:'Qual o melhor filme do ano?'},{...base,id:'b',author_id:'2',content:'Zerei esse jogo no Xbox ontem'}] as unknown as RankablePost[];
  const now=Date.parse('2026-12-10T12:00:00Z');
  assert.equal(rankPostsForUser(posts,{interactedPosts:[],now,declared:['games']})[0].id,'b');
  assert.equal(rankPostsForUser(posts,{interactedPosts:[],now,declared:['cinema']})[0].id,'a');
});
