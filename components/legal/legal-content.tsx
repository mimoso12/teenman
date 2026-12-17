/**
 * Termos de Uso e Responsabilidades + Política de Privacidade do Apollux.
 * Texto único, usado na página /termos e no leitor obrigatório do cadastro.
 *
 * Ao mudar algo relevante, suba TERMS_VERSION (lib/terms-consent.ts): o aceite guardado na conta
 * (user_metadata.terms_version) passa a apontar para uma versão antiga.
 */
import {MIN_AGE, TERMS_UPDATED, TERMS_VERSION} from '../../lib/terms-consent';
export {MIN_AGE, TERMS_UPDATED, TERMS_VERSION} from '../../lib/terms-consent';
export const LEGAL_EMAIL = 'contato@apollux.com.br';

/** Identificação do controlador (LGPD art. 9º, II e III). Preencha razão social e CNPJ quando houver. */
export const CONTROLLER = {
  name: 'Apollux',
  legalName: '',
  document: '',
};

export const legalIndex = [
  {id: 'termos', label: 'Termos de uso', items: [
    ['aceite', 'Aceite'], ['idade', 'Idade mínima'], ['conta', 'Sua conta'], ['convivencia', 'Regras de convivência'],
    ['conteudo', 'Seu conteúdo'], ['salas', 'Salas ao vivo'], ['moderacao', 'Moderação e denúncias'],
    ['responsabilidades', 'Responsabilidades'], ['terceiros', 'Serviços de terceiros'], ['encerramento', 'Encerrar a conta'],
    ['mudancas', 'Mudanças nos termos'], ['foro', 'Lei aplicável'],
  ]},
  {id: 'privacidade', label: 'Privacidade (LGPD)', items: [
    ['controlador', 'Controlador e encarregado'], ['dados', 'Dados que tratamos'], ['bases', 'Finalidades e bases legais'],
    ['compartilhamento', 'Com quem compartilhamos'], ['internacional', 'Transferência internacional'], ['retencao', 'Por quanto tempo'],
    ['direitos', 'Seus direitos'], ['seguranca', 'Segurança e incidentes'], ['adolescentes', 'Adolescentes'],
    ['cookies', 'Cookies e armazenamento'], ['automatizadas', 'Decisões automatizadas'], ['contato', 'Fale com a gente'],
  ]},
] as const;

const mail = <a href={`mailto:${LEGAL_EMAIL}`}>{LEGAL_EMAIL}</a>;

function Section({id, n, title, children}: {id: string; n: string; title: string; children: React.ReactNode}) {
  return <section id={id} className="legal-section" aria-labelledby={`${id}-h`}>
    <h3 id={`${id}-h`}><span className="legal-n">{n}</span>{title}</h3>
    {children}
  </section>;
}

export function LegalContent() {
  const controller = [CONTROLLER.legalName || CONTROLLER.name, CONTROLLER.document && `CNPJ ${CONTROLLER.document}`].filter(Boolean).join(', ');
  return <div className="legal-doc">
    <p className="legal-tldr"><strong>Resumo rápido:</strong> o Apollux é um espaço para falar de música, filmes, séries, games e livros. Você é dono do que posta, responde pelo que posta e precisa respeitar as pessoas. Usamos seus dados só para fazer a plataforma funcionar e mantê-la segura. Nunca vendemos seus dados, e você pode pedir acesso, correção ou exclusão quando quiser. O resumo não substitui o texto completo abaixo.</p>

    <h2 id="termos" className="legal-part"><span>Parte 1</span>Termos de Uso e Responsabilidades</h2>

    <Section id="aceite" n="1.1" title="Aceite">
      <p>Estes Termos regem o uso do Apollux (site, aplicativo e salas ao vivo). Ao criar uma conta, você declara que leu, entendeu e concorda com estes Termos e com a Política de Privacidade da Parte 2. Se não concordar, não crie a conta nem use a plataforma.</p>
    </Section>

    <Section id="idade" n="1.2" title="Idade mínima">
      <p>Você precisa ter <strong>{MIN_AGE} anos ou mais</strong> para criar uma conta. Se tiver entre {MIN_AGE} e 17 anos, use o Apollux com o conhecimento do seu pai, mãe ou responsável legal, que pode falar com a gente a qualquer momento pelo {mail}.</p>
      <p>Contas que pareçam ser de pessoas abaixo da idade mínima podem ser suspensas, e os dados delas são excluídos, conforme o art. 14 da LGPD e o Estatuto Digital da Criança e do Adolescente (Lei nº 15.211/2025).</p>
    </Section>

    <Section id="conta" n="1.3" title="Sua conta">
      <ul>
        <li>Dê informações verdadeiras no cadastro e mantenha seu e-mail atualizado.</li>
        <li>A conta é pessoal e intransferível. Não compartilhe sua senha nem os códigos de verificação.</li>
        <li>Você responde por tudo que acontece na sua conta. Se perceber acesso indevido, troque a senha e avise a gente.</li>
        <li>Não é permitido se passar por outra pessoa, marca ou instituição, nem criar contas em massa ou automatizadas.</li>
      </ul>
    </Section>

    <Section id="convivencia" n="1.4" title="Regras de convivência">
      <p>Discordar faz parte. Atacar pessoas, não. No Apollux é proibido publicar, transmitir ou incentivar:</p>
      <ul>
        <li>discurso de ódio, racismo, LGBTfobia, misoginia, capacitismo ou qualquer discriminação;</li>
        <li>assédio, ameaças, perseguição, bullying ou exposição de alguém para humilhação;</li>
        <li>qualquer conteúdo sexual envolvendo menores de idade, nudez ou conteúdo sexual explícito;</li>
        <li>violência gráfica, apologia a crimes, automutilação ou suicídio;</li>
        <li>dados pessoais de terceiros sem autorização (endereço, telefone, documentos, fotos íntimas);</li>
        <li>golpes, spam, links maliciosos, venda de produtos ilegais ou manipulação de curtidas e seguidores;</li>
        <li>conteúdo que viole direitos autorais, de imagem ou de marca de outras pessoas;</li>
        <li>tentativas de invadir, sobrecarregar, copiar em massa (scraping) ou explorar falhas da plataforma.</li>
      </ul>
    </Section>

    <Section id="conteudo" n="1.5" title="Seu conteúdo">
      <p>O que você publica (textos, imagens, áudio, avaliações e comentários) continua sendo seu. Para que o Apollux funcione, você nos dá uma licença gratuita, não exclusiva e mundial para hospedar, exibir, adaptar o formato e distribuir esse conteúdo dentro da plataforma. A licença vale enquanto o conteúdo estiver publicado.</p>
      <p>Você garante que tem os direitos sobre o que publica e é o único responsável por esse conteúdo e pelas consequências dele. Publicações e informações públicas do perfil podem ser vistas por qualquer pessoa.</p>
    </Section>

    <Section id="salas" n="1.6" title="Salas ao vivo">
      <p>Nas salas, o áudio é transmitido em tempo real para quem estiver ouvindo. As mesmas regras de convivência valem para a voz e para o chat da sala. Quem cria a sala pode silenciar ou remover participantes. Não grave nem divulgue a voz de outras pessoas sem autorização delas.</p>
    </Section>

    <Section id="moderacao" n="1.7" title="Moderação e denúncias">
      <p>Use o botão <strong>Denunciar</strong> para apontar conteúdo ou conduta que quebre estas regras. Podemos remover conteúdo, limitar funções, suspender ou banir contas que violem os Termos ou a lei, de forma proporcional à gravidade. Quando possível, avisamos o motivo, e você pode contestar a decisão pelo {mail}.</p>
      <p>Cumprimos ordens judiciais e, quando a lei exigir, preservamos e entregamos registros às autoridades, nos termos do Marco Civil da Internet (Lei nº 12.965/2014). Conteúdo envolvendo abuso de crianças e adolescentes é removido e comunicado às autoridades competentes.</p>
    </Section>

    <Section id="responsabilidades" n="1.8" title="Responsabilidades">
      <p><strong>Suas:</strong> usar a plataforma de forma lícita, respeitar estes Termos e responder por danos que seu conteúdo ou sua conduta causarem a outras pessoas ou ao Apollux.</p>
      <p><strong>Nossas:</strong> manter a plataforma funcionando com cuidado e segurança razoáveis, proteger seus dados como descrito na Parte 2 e agir sobre denúncias. O Apollux pode passar por manutenções, instabilidades e mudanças de funções. Opiniões publicadas pelos usuários não representam o Apollux. Nada nestes Termos limita direitos que você tenha como consumidor pelo Código de Defesa do Consumidor.</p>
    </Section>

    <Section id="terceiros" n="1.9" title="Serviços de terceiros">
      <p>Alguns recursos usam serviços de terceiros, como login com Google, Discord ou Twitch, prévias e reprodução do Spotify e capas e informações de catálogos (TMDB, RAWG, Google Books e Open Library). Ao usar esses recursos, os termos e políticas desses serviços também se aplicam. Não controlamos o conteúdo nem a disponibilidade deles.</p>
    </Section>

    <Section id="encerramento" n="1.10" title="Encerrar a conta">
      <p>Você pode encerrar sua conta quando quiser, pelas Configurações ou pelo {mail}. Seus dados são excluídos como descrito na seção 2.6. Podemos encerrar contas que violem gravemente ou repetidamente estes Termos.</p>
    </Section>

    <Section id="mudancas" n="1.11" title="Mudanças nos termos">
      <p>Se mudarmos algo importante nestes Termos ou na Política de Privacidade, avisamos dentro da plataforma ou por e-mail antes da mudança valer. Quando a mudança afetar seus direitos, pedimos um novo aceite. A data da versão em vigor fica no topo desta página.</p>
    </Section>

    <Section id="foro" n="1.12" title="Lei aplicável">
      <p>Estes Termos seguem as leis brasileiras, em especial a LGPD (Lei nº 13.709/2018), o Marco Civil da Internet, o Código de Defesa do Consumidor e o Estatuto da Criança e do Adolescente. Fica eleito o foro do seu domicílio.</p>
    </Section>

    <h2 id="privacidade" className="legal-part"><span>Parte 2</span>Política de Privacidade</h2>
    <p className="legal-lead">Esta política segue a Lei Geral de Proteção de Dados (LGPD) e as orientações da Autoridade Nacional de Proteção de Dados (ANPD). Ela explica, em linguagem direta, quais dados tratamos, por quê, com quem e como você controla tudo isso.</p>

    <Section id="controlador" n="2.1" title="Controlador e encarregado">
      <p><strong>Controlador:</strong> {controller}, responsável pelas decisões sobre o tratamento dos seus dados no Apollux.</p>
      <p><strong>Encarregado pelo tratamento de dados (DPO):</strong> é o canal entre você, o Apollux e a ANPD, nos termos do art. 41 da LGPD e da Resolução CD/ANPD nº 18/2024. Fale com o encarregado pelo {mail}.</p>
    </Section>

    <Section id="dados" n="2.2" title="Dados que tratamos">
      <ul>
        <li><strong>Cadastro:</strong> nome, @username, e-mail, senha (guardada só em formato criptografado) e a confirmação de que você tem {MIN_AGE} anos ou mais.</li>
        <li><strong>Login social:</strong> se você entrar com Google, Discord ou Twitch, recebemos nome, e-mail, foto e identificador da conta.</li>
        <li><strong>Perfil e conteúdo:</strong> foto, capa, bio, gostos culturais, publicações, comentários, curtidas, quem você segue e mensagens nas salas.</li>
        <li><strong>Salas ao vivo:</strong> sua voz, transmitida em tempo real enquanto você fala numa sala.</li>
        <li><strong>Integrações:</strong> se você conectar o Spotify, dados de reprodução necessários ao recurso.</li>
        <li><strong>Técnicos:</strong> endereço IP, data e hora de acesso, tipo de navegador e dispositivo e, se você ativar, o token de notificações push.</li>
        <li><strong>Segurança e moderação:</strong> denúncias feitas e recebidas e o histórico de medidas aplicadas.</li>
      </ul>
      <p>Não pedimos dados pessoais sensíveis (art. 5º, II). Evite publicá-los, porque o que você posta pode ficar público.</p>
    </Section>

    <Section id="bases" n="2.3" title="Finalidades e bases legais">
      <div className="legal-table" role="table" aria-label="Finalidades e bases legais">
        <div role="row" className="legal-row is-head"><span role="columnheader">Para quê</span><span role="columnheader">Base legal (LGPD)</span></div>
        <div role="row" className="legal-row"><span role="cell">Criar e manter sua conta, login e perfil; publicar e exibir conteúdo; salas ao vivo</span><span role="cell">Execução de contrato (art. 7º, V)</span></div>
        <div role="row" className="legal-row"><span role="cell">Enviar códigos de verificação e avisos essenciais da conta</span><span role="cell">Execução de contrato (art. 7º, V)</span></div>
        <div role="row" className="legal-row"><span role="cell">Guardar registros de acesso (IP, data e hora)</span><span role="cell">Obrigação legal (art. 7º, II, e Marco Civil, art. 15)</span></div>
        <div role="row" className="legal-row"><span role="cell">Moderação, prevenção a fraudes e proteção da comunidade</span><span role="cell">Legítimo interesse (art. 7º, IX) e exercício regular de direitos (art. 7º, VI)</span></div>
        <div role="row" className="legal-row"><span role="cell">Recomendar conteúdo e melhorar a plataforma</span><span role="cell">Legítimo interesse (art. 7º, IX), sempre respeitando suas expectativas</span></div>
        <div role="row" className="legal-row"><span role="cell">Notificações push e conexão com Spotify</span><span role="cell">Consentimento (art. 7º, I), que você pode retirar a qualquer momento</span></div>
      </div>
      <p>Seguimos os princípios do art. 6º da LGPD: usamos só os dados necessários para cada finalidade e nunca para fins incompatíveis com os informados aqui.</p>
    </Section>

    <Section id="compartilhamento" n="2.4" title="Com quem compartilhamos">
      <p><strong>Nunca vendemos seus dados.</strong> Compartilhamos apenas com operadores que nos ajudam a fazer o Apollux funcionar, sob contrato e só para essa finalidade:</p>
      <ul>
        <li>Supabase: banco de dados, autenticação e armazenamento de imagens;</li>
        <li>Resend: envio de e-mails e códigos de verificação;</li>
        <li>LiveKit: transmissão de áudio das salas ao vivo;</li>
        <li>Google (Gemini): geração de sugestões e vibes com inteligência artificial, sem enviar seu e-mail ou senha;</li>
        <li>provedores de hospedagem e de notificações push do seu navegador.</li>
      </ul>
      <p>Também compartilhamos dados quando a lei ou uma ordem judicial exigir, e com Google, Discord, Twitch ou Spotify quando você mesmo escolhe se conectar a eles.</p>
    </Section>

    <Section id="internacional" n="2.5" title="Transferência internacional">
      <p>Parte dos nossos operadores guarda ou processa dados fora do Brasil, principalmente nos Estados Unidos e na União Europeia. Essas transferências seguem o art. 33 da LGPD e o Regulamento de Transferência Internacional da ANPD (Resolução CD/ANPD nº 19/2024), com cláusulas contratuais e garantias de segurança equivalentes às exigidas no Brasil.</p>
    </Section>

    <Section id="retencao" n="2.6" title="Por quanto tempo">
      <ul>
        <li>Dados da conta e conteúdo: enquanto sua conta existir.</li>
        <li>Registros de acesso: 6 meses, como exige o Marco Civil da Internet.</li>
        <li>Depois que você encerra a conta, eliminamos ou anonimizamos seus dados em até 30 dias. Só guardamos o que a lei mandar ou o que for necessário para exercer direitos em processos (art. 16 da LGPD).</li>
      </ul>
    </Section>

    <Section id="direitos" n="2.7" title="Seus direitos">
      <p>Pelo art. 18 da LGPD, você pode pedir, de graça e a qualquer momento:</p>
      <ul className="legal-rights">
        <li>confirmação de que tratamos seus dados;</li>
        <li>acesso aos seus dados;</li>
        <li>correção de dados incompletos ou errados;</li>
        <li>anonimização, bloqueio ou eliminação de dados desnecessários ou tratados em desacordo com a lei;</li>
        <li>portabilidade para outro serviço;</li>
        <li>eliminação dos dados tratados com seu consentimento;</li>
        <li>informação sobre com quem compartilhamos;</li>
        <li>informação sobre a possibilidade de não consentir e suas consequências;</li>
        <li>revogação do consentimento;</li>
        <li>revisão de decisões tomadas só por meios automatizados (art. 20);</li>
        <li>oposição a tratamentos feitos sem consentimento, se estiverem em desacordo com a lei.</li>
      </ul>
      <p>Para exercer qualquer um deles, escreva para {mail} a partir do e-mail da sua conta. Respondemos em até 15 dias. Se achar que seu pedido não foi atendido, você pode reclamar diretamente na <a href="https://www.gov.br/anpd" target="_blank" rel="noreferrer">ANPD</a>.</p>
    </Section>

    <Section id="seguranca" n="2.8" title="Segurança e incidentes">
      <p>Usamos conexão criptografada (HTTPS), senhas com hash, controle de acesso por linha no banco de dados, verificação de e-mail por código e acesso interno restrito. Nenhum sistema é 100% invulnerável. Se acontecer um incidente de segurança que possa trazer risco ou dano relevante a você, comunicamos a ANPD e as pessoas afetadas nos prazos da Resolução CD/ANPD nº 15/2024.</p>
    </Section>

    <Section id="adolescentes" n="2.9" title="Adolescentes">
      <p>Tratamos dados de adolescentes sempre no seu melhor interesse (art. 14 da LGPD e Enunciado CD/ANPD nº 1/2023). Não usamos esses dados para publicidade direcionada nem para criar perfis comerciais. Pais e responsáveis podem pedir informações, correção ou exclusão pelo {mail}.</p>
    </Section>

    <Section id="cookies" n="2.10" title="Cookies e armazenamento">
      <p>Usamos apenas cookies e armazenamento local <strong>essenciais</strong>: os que mantêm você logado com segurança e guardam preferências como volume e configurações. Não usamos cookies de publicidade nem de rastreamento entre sites. Bloquear os essenciais no navegador pode impedir o login.</p>
    </Section>

    <Section id="automatizadas" n="2.11" title="Decisões automatizadas">
      <p>O feed e as recomendações usam seus gostos e interações para sugerir conteúdo, e algumas funções usam inteligência artificial para gerar sugestões. Nada disso decide sozinho sobre seus direitos. Punições de moderação passam por análise. Você pode pedir explicações sobre os critérios ou a revisão de qualquer decisão automatizada (art. 20 da LGPD).</p>
    </Section>

    <Section id="contato" n="2.12" title="Fale com a gente">
      <p>Dúvidas, pedidos sobre seus dados ou denúncias: {mail}. Autoridade Nacional de Proteção de Dados: <a href="https://www.gov.br/anpd" target="_blank" rel="noreferrer">gov.br/anpd</a>.</p>
    </Section>

    <p className="legal-version">Versão {TERMS_VERSION} · atualizada em {TERMS_UPDATED}</p>
  </div>;
}
