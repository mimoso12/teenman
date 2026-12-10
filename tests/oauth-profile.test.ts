import test from 'node:test';
import assert from 'node:assert/strict';
import {discordAvatarUrl, discordUsernameBase, googleAvatarUrl, twitchAvatarUrl, googleUsernameBase, oauthSource, toUsername, usernameCandidates} from '../lib/oauth-profile';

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

test('Discord: @ do username, foto só do CDN oficial e provedor certo', () => {
  assert.equal(discordUsernameBase('joao.gamer', 'j@x.com', 'João'), 'joao_gamer');
  assert.equal(discordUsernameBase('Velho#1234', 'j@x.com', ''), 'velho');
  assert.equal(discordUsernameBase('', 'maria.luiza@gmail.com', ''), 'maria_luiza');
  assert.equal(discordAvatarUrl('https://cdn.discordapp.com/avatars/123/abc.png'), 'https://cdn.discordapp.com/avatars/123/abc.png?size=512');
  assert.equal(discordAvatarUrl('https://cdn.discordapp.com/attachments/1/2/x.png'), null);
  assert.equal(discordAvatarUrl('https://cdn.discordapp.com.evil.example/avatars/1/a.png'), null);
  assert.equal(discordAvatarUrl('http://cdn.discordapp.com/avatars/1/a.png'), null);
  assert.equal(oauthSource(['discord'], ''), 'discord');
  assert.equal(oauthSource(['google'], 'https://accounts.google.com'), 'google');
  assert.equal(oauthSource(['google', 'discord'], 'https://discord.com/api'), 'discord');
  assert.equal(oauthSource(['email'], ''), null);
});

test('Twitch: foto só do CDN oficial em 300x300 e provedor pelo emissor', () => {
  assert.equal(twitchAvatarUrl('https://static-cdn.jtvnw.net/jtv_user_pictures/abc-profile_image-70x70.png'), 'https://static-cdn.jtvnw.net/jtv_user_pictures/abc-profile_image-300x300.png');
  assert.equal(twitchAvatarUrl('https://static-cdn.jtvnw.net/user-default-pictures-uv/x-profile_image-300x300.png'), 'https://static-cdn.jtvnw.net/user-default-pictures-uv/x-profile_image-300x300.png');
  assert.equal(twitchAvatarUrl('https://static-cdn.jtvnw.net/previews-ttv/live.jpg'), null);
  assert.equal(twitchAvatarUrl('https://static-cdn.jtvnw.net.evil.example/jtv_user_pictures/a.png'), null);
  assert.equal(oauthSource(['twitch'], ''), 'twitch');
  assert.equal(oauthSource(['google', 'twitch'], 'https://id.twitch.tv/oauth2'), 'twitch');
  assert.equal(oauthSource(['google', 'twitch'], 'https://accounts.google.com'), 'google');
  assert.equal(discordUsernameBase('GamerPro_BR', '', ''), 'gamerpro_br');
});
