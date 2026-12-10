import test from 'node:test';
import assert from 'node:assert/strict';
import {isAllowedProfileImage,normalizeProfile,profileImage} from '../lib/profile';
test('imagens de perfil rejeitam SVG, HTML, arquivos vazios e excesso de tamanho',()=>{
  for(const type of ['image/jpeg','image/png','image/webp','image/gif'])assert.ok(isAllowedProfileImage({type,size:5*1024*1024}));
  for(const file of [{type:'image/svg+xml',size:100},{type:'text/html',size:100},{type:'image/png',size:0},{type:'image/jpeg',size:5*1024*1024+1}])assert.equal(isAllowedProfileImage(file),false);
});
test('links de imagem não aceitam protocolos executáveis ou credenciais',()=>{
  assert.equal(profileImage('https://example.com/avatar.jpg'),'https://example.com/avatar.jpg');
  for(const value of ['javascript:alert(1)','data:image/svg+xml,<svg/>','https://secret@example.com/avatar.jpg','http://example.com/a.jpg'])assert.equal(profileImage(value),null);
});
test('metadados antigos são compatíveis e JSON de vibe inválido não é renderizado',()=>{
  const profile=normalizeProfile({id:'test-user',display_name:'Pessoa'});
  assert.equal(profile.bio,'');assert.equal(profile.username,null);assert.equal(profile.current_ai_vibe,null);
  assert.equal(normalizeProfile({...profile,current_ai_vibe:{vibeName:'<script>'} as never}).current_ai_vibe,null);
});
import {normalizePinned,normalizeTags} from '../lib/profile-culture';
test('afinidades e vibe fixada só aceitam valores conhecidos e capas https',()=>{
  assert.deepEqual(normalizeTags(['musica','games','musica','<script>',3]),['musica','games']);
  assert.equal(normalizeTags('musica').length,0);
  assert.equal(normalizePinned({kind:'music',id:'curto',title:'X'}),null);
  assert.equal(normalizePinned({kind:'podcast',id:'1',title:'X'}),null);
  const book=normalizePinned({kind:'book',id:'OL1W',title:'  Torto   Arado ',subtitle:'Itamar Vieira Junior',cover:'javascript:alert(1)'});
  assert.deepEqual(book,{kind:'book',id:'OL1W',title:'Torto Arado',subtitle:'Itamar Vieira Junior',cover:null});
  assert.equal(normalizePinned({kind:'movie',id:'movie-1',title:'Duna',cover:'https://image.tmdb.org/t/p/w500/a.jpg'})?.cover,'https://image.tmdb.org/t/p/w500/a.jpg');
});
