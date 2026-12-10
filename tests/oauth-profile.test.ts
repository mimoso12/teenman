import test from 'node:test';
import assert from 'node:assert/strict';
import {googleAvatarUrl, googleUsernameBase, toUsername, usernameCandidates} from '../lib/oauth-profile';

test('@username do Google vem do e-mail e respeita o formato do Apollux', () => {
  assert.equal(googleUsernameBase('Joao.Silva+promo@gmail.com', 'João Silva'), 'joao_silva');
  assert.equal(googleUsernameBase('ana-clara@empresa.com.br', ''), 'ana_clara');
  assert.equal(googleUsernameBase('ab@gmail.com', 'Álvaro Núñez'), 'alvaro_nunez');
  assert.equal(googleUsernameBase('x@y.com', '李'), 'membro');
  assert.equal(toUsername('um.nome.muito.grande.demais.para.caber'), 'um_nome_muito_grande_dem');
  for (const name of usernameCandidates('joao_silva')) assert.match(name, /^[a-z0-9_]{3,24}$/);
  const list = usernameCandidates('a'.repeat(24), () => 0.5);
  assert.equal(list[0], 'a'.repeat(24));
  assert.ok(list.slice(1).every(name => name.length <= 24 && /\d+$/.test(name)));
});

test('foto do Google: só o CDN do Google, em 400px', () => {
  assert.equal(googleAvatarUrl('https://lh3.googleusercontent.com/a/ACg8ocK_abc=s96-c'), 'https://lh3.googleusercontent.com/a/ACg8ocK_abc=s400-c');
  assert.equal(googleAvatarUrl('https://lh3.googleusercontent.com/a/ACg8ocK_abc'), 'https://lh3.googleusercontent.com/a/ACg8ocK_abc');
  assert.equal(googleAvatarUrl('http://lh3.googleusercontent.com/a/x=s96-c'), null);
  assert.equal(googleAvatarUrl('https://evil.example/googleusercontent.com/a.png'), null);
  assert.equal(googleAvatarUrl('https://googleusercontent.com.evil.example/a.png'), null);
  assert.equal(googleAvatarUrl('https://169.254.169.254/latest/meta-data'), null);
  assert.equal(googleAvatarUrl('https://lh3.googleusercontentXcom/a.png'), null);
  assert.equal(googleAvatarUrl('não é url'), null);
});
