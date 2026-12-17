/**
 * Termos de Uso e Responsabilidades + Política de Privacidade do Apollux.
 * Texto único, usado na página /termos, no leitor obrigatório do cadastro,
 * na página de completar cadastro e na área do responsável legal.
 *
 * Ao mudar algo relevante, suba TERMS_VERSION (lib/terms-consent.ts): o aceite
 * guardado na conta (app_metadata.terms_version) passa a apontar para a versão antiga.
 *
 * Base: LGPD (Lei 13.709/2018) e resoluções da ANPD; ECA Digital (Lei 15.211/2025);
 * ECA (Lei 8.069/1990); Marco Civil da Internet (Lei 12.965/2014); Código Civil;
 * Código de Defesa do Consumidor; Lei de Direitos Autorais (Lei 9.610/1998).
 */
import {ADULT_AGE, LINK_AGE, MIN_AGE} from '../../lib/age-policy';
import {TERMS_UPDATED, TERMS_VERSION} from '../../lib/terms-consent';
export {TERMS_UPDATED, TERMS_VERSION} from '../../lib/terms-consent';
export {MIN_AGE} from '../../lib/age-policy';
export const LEGAL_EMAIL = 'contato@apollux.com.br';

/** Identificação do controlador (LGPD art. 9º, II e III). Preencha razão social e CNPJ quando houver. */
export const CONTROLLER = {
  name: 'Apollux',
  legalName: '',
  document: '',
};

export const legalIndex = [
  {id: 'termos', label: 'Termos de uso', items: [
    ['sobre', 'O que é o Apollux'], ['aceite', 'Aceite e vigência'], ['idade', 'Idade e contas de adolescentes'],
    ['conta', 'Sua conta'], ['convivencia', 'Regras de convivência'], ['conteudo', 'Seu conteúdo'],
    ['salas', 'Salas ao vivo'], ['moderacao', 'Denúncias e moderação'], ['responsabilidades', 'Responsabilidades'],
    ['terceiros', 'Serviços de terceiros'], ['encerramento', 'Encerrar a conta'], ['mudancas', 'Mudanças nos termos'],
    ['foro', 'Lei aplicável e foro'],
  ]},
  {id: 'privacidade', label: 'Privacidade (LGPD)', items: [
    ['controlador', 'Controlador e encarregado'], ['dados', 'Dados que tratamos'], ['bases', 'Finalidades e bases legais'],
    ['adolescentes', 'Dados de adolescentes'], ['compartilhamento', 'Com quem compartilhamos'],
    ['internacional', 'Transferência internacional'], ['retencao', 'Por quanto tempo'], ['direitos', 'Seus direitos'],
    ['seguranca', 'Segurança e incidentes'], ['cookies', 'Cookies e armazenamento'],
    ['automatizadas', 'Decisões automatizadas'], ['contato', 'Fale com a gente'],
  ]},
] as const;

const mail = <a href={`mailto:${LEGAL_EMAIL}`}>{LEGAL_EMAIL}</a>;
const anpd = <a href="https://www.gov.br/anpd" target="_blank" rel="noreferrer">ANPD</a>;

function Section({id, n, title, children}: {id: string; n: string; title: string; children: React.ReactNode}) {
  return <section id={id} className="legal-section" aria-labelledby={`${id}-h`}>
    <h3 id={`${id}-h`}><span className="legal-n">{n}</span>{title}</h3>
    {children}
  </section>;
}

function Row({what, basis}: {what: string; basis: string}) {
  return <div role="row" className="legal-row"><span role="cell">{what}</span><span role="cell">{basis}</span></div>;
}

export function LegalContent() {
  const controller = [CONTROLLER.legalName || CONTROLLER.name, CONTROLLER.document && `CNPJ ${CONTROLLER.document}`].filter(Boolean).join(', ');
  return <div className="legal-doc">
    <div className="legal-tldr">
      <p><strong>Em 30 segundos:</strong></p>
      <ul>
        <li>O Apollux é uma rede social para falar de música, filmes, séries, games e livros.</li>
        <li>É preciso ter <strong>{MIN_AGE} anos ou mais</strong>. De {MIN_AGE} a {LINK_AGE - 1} anos, a conta só funciona <strong>vinculada a um responsável legal</strong>, que autoriza por e-mail e pode encerrar a conta quando quiser.</li>
        <li>O que você posta é seu, e você responde por isso. Respeito é obrigatório.</li>
        <li>Usamos seus dados só para a plataforma funcionar e ficar segura. Não vendemos dados e não fazemos publicidade direcionada a adolescentes.</li>
        <li>Você pode pedir acesso, correção ou exclusão dos seus dados a qualquer momento.</li>
      </ul>
      <p className="legal-tldr-foot">Este resumo ajuda, mas não substitui o texto completo abaixo.</p>
    </div>

    <h2 id="termos" className="legal-part"><span>Parte 1</span>Termos de Uso e Responsabilidades</h2>

    <Section id="sobre" n="1.1" title="O que é o Apollux">
      <p>O Apollux é uma rede social, no sentido do art. 2º, III, da Lei nº 15.211/2025 (ECA Digital): um espaço para compartilhar opiniões, avaliações, publicações e conversas por voz sobre cultura pop. Como provedor de aplicação de internet (Lei nº 12.965/2014, Marco Civil da Internet, art. 5º, VII), o Apollux oferece a estrutura técnica, e o conteúdo é produzido pelas pessoas que usam a plataforma.</p>
    </Section>

    <Section id="aceite" n="1.2" title="Aceite e vigência">
      <p>Estes Termos são um contrato entre você e o Apollux. Para criar uma conta, você precisa ler este documento até o fim e marcar que concorda, tanto com os Termos (Parte 1) quanto com a Política de Privacidade (Parte 2). Guardamos a versão aceita e a data do aceite.</p>
      <p>De {MIN_AGE} a {LINK_AGE - 1} anos, o aceite só vale com a autorização do responsável legal, que também lê e aceita este documento (Código Civil, art. 3º, e item 1.3). Se você não concorda, não crie a conta.</p>
    </Section>

    <Section id="idade" n="1.3" title="Idade e contas de adolescentes">
      <p>As regras mudam conforme a faixa de idade:</p>
      <div className="legal-ages">
        <div className="legal-age is-blocked"><strong>Menos de {MIN_AGE} anos</strong><span>Não pode ter conta.</span></div>
        <div className="legal-age is-linked"><strong>{MIN_AGE} a {LINK_AGE - 1} anos</strong><span>Conta vinculada a um responsável legal, que precisa autorizar.</span></div>
        <div className="legal-age"><strong>{LINK_AGE} e {ADULT_AGE - 1} anos</strong><span>Conta própria, com o conhecimento do responsável.</span></div>
        <div className="legal-age"><strong>{ADULT_AGE} anos ou mais</strong><span>Conta própria.</span></div>
      </div>
      <p><strong>Menos de {MIN_AGE} anos.</strong> O Apollux não é feito para crianças e não aceita contas de quem tem menos de {MIN_AGE} anos. Essa é uma regra da plataforma, adotada para dar à criança a proteção especial prevista no Estatuto da Criança e do Adolescente (art. 2º), na LGPD (art. 14) e no ECA Digital. Quando houver indícios fundados de que uma conta é usada por alguém abaixo dessa idade, a conta é suspensa. O responsável pode contestar a suspensão por um procedimento rápido e acessível (ECA Digital, art. 24, § 4º). Confirmada a idade, a conta e os dados são excluídos.</p>
      <p><strong>De {MIN_AGE} a {LINK_AGE - 1} anos.</strong> O ECA Digital (art. 24) exige que contas de quem tem até 16 anos em redes sociais fiquem vinculadas a um responsável legal. Além disso, o Código Civil (art. 3º) considera quem tem menos de 16 anos absolutamente incapaz para os atos da vida civil: quem contrata em nome dele é o responsável (art. 1.634, VII). Por isso:</p>
      <ul>
        <li>no cadastro, você informa sua data de nascimento e o nome e o e-mail do seu responsável legal;</li>
        <li>o responsável recebe um link pessoal, lê estes Termos e autoriza ou recusa a conta;</li>
        <li>até a autorização, a conta fica bloqueada. Se o responsável recusar, a conta e os dados são excluídos;</li>
        <li>depois de autorizar, o responsável pode, pelo mesmo link, desvincular e encerrar a conta a qualquer momento;</li>
        <li>o responsável pode pedir informações, correção ou exclusão dos dados pelo {mail}.</li>
      </ul>
      <p><strong>{LINK_AGE} e {ADULT_AGE - 1} anos.</strong> Você é relativamente incapaz (Código Civil, art. 4º, I) e deve usar o Apollux com o conhecimento do seu responsável, que pode falar com a gente pelo {mail}.</p>
      <p><strong>Verificação.</strong> A idade é informada no cadastro e confirmada, até {LINK_AGE - 1} anos, pela autorização do responsável. Havendo indícios fundados de idade ou de vínculo falsos, podemos pedir confirmação adicional de identidade ou de idade (ECA Digital, art. 24, § 3º). Os dados usados para verificar a idade servem só para isso (ECA Digital, art. 13). Mentir sobre a idade ou sobre quem é o responsável viola estes Termos e leva à suspensão da conta.</p>
    </Section>

    <Section id="conta" n="1.4" title="Sua conta">
      <ul>
        <li>Use dados verdadeiros no cadastro e mantenha seu e-mail atualizado.</li>
        <li>A conta é pessoal e intransferível. Não compartilhe sua senha nem os códigos de verificação com ninguém.</li>
        <li>Você responde pelo que é feito na sua conta. Se perceber um acesso estranho, troque a senha e avise a gente.</li>
        <li>É proibido se passar por outra pessoa, marca ou instituição, criar contas em massa ou usar robôs.</li>
      </ul>
    </Section>

    <Section id="convivencia" n="1.5" title="Regras de convivência">
      <p>Discordar faz parte. Atacar pessoas, não. No Apollux é proibido publicar, transmitir, compartilhar ou incentivar:</p>
      <ul>
        <li>discurso de ódio ou discriminação por raça, cor, etnia, religião, origem, gênero, orientação sexual, identidade de gênero ou deficiência;</li>
        <li>assédio, ameaça, perseguição, bullying ou cyberbullying, inclusive contra figuras públicas;</li>
        <li><strong>qualquer conteúdo sexual envolvendo crianças ou adolescentes</strong>, aliciamento ou tentativa de contato com essa intenção;</li>
        <li>nudez, conteúdo sexual explícito ou imagens íntimas de qualquer pessoa sem consentimento;</li>
        <li>violência gráfica, apologia a crimes, incentivo à automutilação, ao suicídio ou a desafios perigosos;</li>
        <li>dados pessoais de outras pessoas sem autorização, como endereço, telefone, documentos ou fotos (doxxing);</li>
        <li>golpes, spam, links maliciosos, apostas, venda de produtos ilegais ou manipulação de curtidas e seguidores;</li>
        <li>conteúdo que viole direitos autorais, de imagem ou de marca;</li>
        <li>tentativas de invadir, sobrecarregar, copiar em massa (scraping) ou explorar falhas da plataforma.</li>
      </ul>
    </Section>

    <Section id="conteudo" n="1.6" title="Seu conteúdo">
      <p>O que você publica (textos, imagens, áudio, avaliações e comentários) continua sendo seu. Para que o Apollux funcione, você nos dá uma licença gratuita, não exclusiva e válida no mundo todo para hospedar, exibir, adaptar o formato e distribuir esse conteúdo dentro da plataforma, só enquanto ele estiver publicado.</p>
      <p>Você garante que tem os direitos sobre o que publica, inclusive os direitos autorais (Lei nº 9.610/1998) e de imagem de quem aparece no conteúdo, e responde por ele. Publicações e informações públicas do perfil podem ser vistas por qualquer pessoa.</p>
    </Section>

    <Section id="salas" n="1.7" title="Salas ao vivo">
      <p>Nas salas, o áudio é transmitido em tempo real para quem está ouvindo. As regras de convivência valem para a voz e para o chat. Quem cria a sala pode silenciar ou remover participantes. Não grave nem divulgue a voz de outras pessoas sem autorização delas.</p>
    </Section>

    <Section id="moderacao" n="1.8" title="Denúncias e moderação">
      <p><strong>Como denunciar.</strong> Use o botão <strong>Denunciar</strong> em publicações, perfis e salas, ou escreva para {mail}. A denúncia é feita pela sua conta, e não aceitamos denúncias anônimas (ECA Digital, arts. 28 e 29, §§ 2º e 3º). Quem denuncia de má-fé ou abusa do canal também pode ser penalizado (arts. 32 e 33).</p>
      <p><strong>Proteção de crianças e adolescentes.</strong> Quando recebemos uma notificação, removemos conteúdo que viole direitos de crianças e adolescentes sem precisar de ordem judicial (ECA Digital, art. 29). Conteúdo com aparente exploração ou abuso sexual, sequestro ou aliciamento é removido, comunicado às autoridades competentes e preservado pelo prazo legal (art. 27).</p>
      <p><strong>Outros conteúdos.</strong> Imagens íntimas divulgadas sem consentimento são removidas a pedido da pessoa exposta (Marco Civil, art. 21). O restante é analisado com base nestes Termos e na lei, e cumprimos as ordens judiciais.</p>
      <p><strong>Medidas.</strong> Conforme a gravidade e a repetição, podemos remover conteúdo, limitar funções, suspender ou encerrar a conta.</p>
      <p><strong>Contestação.</strong> Quando um conteúdo seu for removido ou sua conta for restringida, avisamos o motivo e dizemos se a análise foi humana ou automatizada. Você pode recorrer pelo {mail}. A resposta sai em até 15 dias, e na revisão sempre há análise humana (ECA Digital, art. 30).</p>
    </Section>

    <Section id="responsabilidades" n="1.9" title="Responsabilidades">
      <p><strong>Suas:</strong> usar o Apollux de forma lícita, seguir estes Termos e responder pelos danos que seu conteúdo ou sua conduta causarem a outras pessoas ou ao Apollux.</p>
      <p><strong>Do responsável legal</strong> (contas de {MIN_AGE} a {LINK_AGE - 1} anos): acompanhar o uso da plataforma pelo adolescente e responder por ele nos termos da lei civil.</p>
      <p><strong>Nossas:</strong> manter a plataforma funcionando com cuidado e segurança, proteger seus dados como descrito na Parte 2, agir sobre as denúncias e cumprir as obrigações de proteção de crianças e adolescentes. O Apollux pode passar por manutenções e instabilidades, e as funções podem mudar. As opiniões dos usuários não representam o Apollux.</p>
      <p>Nada nestes Termos limita os direitos que você tem como consumidor pelo Código de Defesa do Consumidor.</p>
    </Section>

    <Section id="terceiros" n="1.10" title="Serviços de terceiros">
      <p>Alguns recursos usam serviços de terceiros, como login com Google, Discord ou Twitch, prévias e reprodução do Spotify e informações de catálogo (TMDB, RAWG, Google Books e Open Library). Ao usá-los, os termos e as políticas desses serviços também se aplicam. Não controlamos o conteúdo nem a disponibilidade deles.</p>
    </Section>

    <Section id="encerramento" n="1.11" title="Encerrar a conta">
      <p>Você pode encerrar sua conta quando quiser, em Configurações ou pelo {mail}. Nas contas vinculadas, o responsável também pode encerrar pelo link de gerenciamento. Também podemos encerrar contas que violem estes Termos de forma grave ou repetida. Depois do encerramento, os dados seguem o item 2.7.</p>
    </Section>

    <Section id="mudancas" n="1.12" title="Mudanças nos termos">
      <p>Se mudarmos algo importante nestes Termos ou na Política de Privacidade, avisamos na plataforma ou por e-mail antes de a mudança valer. Se a mudança afetar seus direitos ou a forma como tratamos seus dados, pedimos um novo aceite. A versão em vigor fica indicada no fim deste documento.</p>
    </Section>

    <Section id="foro" n="1.13" title="Lei aplicável e foro">
      <p>Estes Termos seguem a lei brasileira, em especial a LGPD (Lei nº 13.709/2018), o ECA Digital (Lei nº 15.211/2025), o Estatuto da Criança e do Adolescente (Lei nº 8.069/1990), o Marco Civil da Internet (Lei nº 12.965/2014), o Código Civil e o Código de Defesa do Consumidor. Qualquer disputa será resolvida no foro do seu domicílio (CDC, art. 101, I).</p>
    </Section>

    <h2 id="privacidade" className="legal-part"><span>Parte 2</span>Política de Privacidade</h2>
    <p className="legal-lead">Esta política segue a Lei Geral de Proteção de Dados (LGPD) e as normas e orientações da Autoridade Nacional de Proteção de Dados (ANPD), que também fiscaliza o ECA Digital. Ela explica quais dados tratamos, por quê, com qual base legal, com quem e por quanto tempo, e como você controla tudo isso (LGPD, art. 9º).</p>

    <Section id="controlador" n="2.1" title="Controlador e encarregado">
      <p><strong>Controlador</strong> (LGPD, art. 5º, VI): {controller}, quem decide como os seus dados são tratados no Apollux.</p>
      <p><strong>Encarregado pelo tratamento de dados (DPO)</strong> (LGPD, art. 41, e Resolução CD/ANPD nº 18/2024): o canal de comunicação entre você, o Apollux e a ANPD. Fale com o encarregado pelo {mail}.</p>
    </Section>

    <Section id="dados" n="2.2" title="Dados que tratamos">
      <ul>
        <li><strong>Cadastro:</strong> nome, @username, e-mail, senha (guardada só como hash criptográfico), data de nascimento e o registro do seu aceite (versão e data).</li>
        <li><strong>Responsável legal</strong> (contas de {MIN_AGE} a {LINK_AGE - 1} anos): nome e e-mail do responsável e o registro da autorização (data, hora, endereço IP e navegador).</li>
        <li><strong>Login social:</strong> se você entra com Google, Discord ou Twitch, recebemos nome, e-mail, foto e o identificador da conta.</li>
        <li><strong>Perfil e conteúdo:</strong> foto, capa, bio, gostos culturais, publicações, comentários, curtidas, quem você segue e mensagens nas salas.</li>
        <li><strong>Salas ao vivo:</strong> sua voz, transmitida em tempo real enquanto você fala.</li>
        <li><strong>Integrações:</strong> se você conecta o Spotify, os dados de reprodução necessários ao recurso.</li>
        <li><strong>Técnicos:</strong> endereço IP, data e hora de acesso, navegador e dispositivo e, se você ativar, o identificador das notificações push.</li>
        <li><strong>Segurança e moderação:</strong> as denúncias que você faz e recebe e as medidas aplicadas.</li>
      </ul>
      <p>Não pedimos dados pessoais sensíveis (LGPD, art. 5º, II). A data de nascimento não aparece no seu perfil.</p>
    </Section>

    <Section id="bases" n="2.3" title="Finalidades e bases legais">
      <div className="legal-table" role="table" aria-label="Finalidades e bases legais">
        <div role="row" className="legal-row is-head"><span role="columnheader">Para quê</span><span role="columnheader">Base legal</span></div>
        <Row what="Criar e manter sua conta, login, perfil, publicações e salas ao vivo" basis="Execução de contrato (LGPD, art. 7º, V)"/>
        <Row what="Enviar códigos de verificação e avisos essenciais da conta" basis="Execução de contrato (art. 7º, V)"/>
        <Row what="Verificar a idade, vincular e notificar o responsável legal de contas de 13 a 15 anos" basis="Cumprimento de obrigação legal (art. 7º, II; ECA Digital, arts. 13 e 24)"/>
        <Row what="Guardar registros de acesso (IP, data e hora) por 6 meses" basis="Cumprimento de obrigação legal (art. 7º, II; Marco Civil, art. 15)"/>
        <Row what="Remover e comunicar às autoridades conteúdo de abuso contra crianças e adolescentes" basis="Cumprimento de obrigação legal (art. 7º, II; ECA Digital, art. 27)"/>
        <Row what="Moderação, prevenção a fraudes e defesa em processos" basis="Legítimo interesse (art. 7º, IX) e exercício regular de direitos (art. 7º, VI)"/>
        <Row what="Recomendar conteúdo no feed e melhorar a plataforma" basis="Legítimo interesse (art. 7º, IX), sem uso para publicidade"/>
        <Row what="Notificações push e conexão com o Spotify" basis="Consentimento (art. 7º, I), que você pode retirar a qualquer momento"/>
      </div>
      <p>Seguimos os princípios do art. 6º da LGPD: finalidade, adequação, necessidade, transparência, segurança, prevenção, não discriminação e responsabilização. Não usamos dados para fins diferentes dos informados aqui.</p>
    </Section>

    <Section id="adolescentes" n="2.4" title="Dados de adolescentes">
      <p>Todo tratamento de dados de adolescentes segue o seu <strong>melhor interesse</strong> (LGPD, art. 14, e Enunciado CD/ANPD nº 1/2023). Na prática:</p>
      <ul>
        <li>não criamos perfis comportamentais de crianças e adolescentes para publicidade, e não fazemos análise emocional com esse fim (ECA Digital, arts. 22 e 26);</li>
        <li>os dados usados para verificar a idade e o vínculo servem só para isso (ECA Digital, art. 13);</li>
        <li>coletamos só o necessário e explicamos tudo em linguagem simples (LGPD, art. 14, § 6º);</li>
        <li>de {MIN_AGE} a {LINK_AGE - 1} anos, o responsável exerce os direitos do titular junto com o adolescente e pode, a qualquer momento, encerrar a conta;</li>
        <li>se descobrirmos dados de alguém com menos de {MIN_AGE} anos, eles são excluídos.</li>
      </ul>
    </Section>

    <Section id="compartilhamento" n="2.5" title="Com quem compartilhamos">
      <p><strong>Não vendemos seus dados.</strong> Compartilhamos só com operadores que fazem o Apollux funcionar, por contrato e apenas para essa finalidade:</p>
      <ul>
        <li><strong>Supabase:</strong> banco de dados, autenticação e armazenamento de imagens;</li>
        <li><strong>Resend:</strong> envio de e-mails, como os códigos e os pedidos de autorização ao responsável;</li>
        <li><strong>LiveKit:</strong> transmissão de áudio das salas ao vivo;</li>
        <li><strong>Google (Gemini):</strong> geração de sugestões com inteligência artificial, sem envio do seu e-mail, senha ou data de nascimento;</li>
        <li>provedores de hospedagem e o serviço de notificações push do seu navegador.</li>
      </ul>
      <p>Também compartilhamos dados quando a lei ou uma ordem judicial exige, nas comunicações obrigatórias do ECA Digital (art. 27) e com Google, Discord, Twitch ou Spotify quando você escolhe se conectar a eles.</p>
    </Section>

    <Section id="internacional" n="2.6" title="Transferência internacional">
      <p>Alguns operadores guardam ou processam dados fora do Brasil, principalmente nos Estados Unidos e na União Europeia. Essas transferências seguem o art. 33 da LGPD e o Regulamento de Transferência Internacional de Dados (Resolução CD/ANPD nº 19/2024), com cláusulas contratuais e garantias de proteção equivalentes às da lei brasileira.</p>
    </Section>

    <Section id="retencao" n="2.7" title="Por quanto tempo">
      <ul>
        <li><strong>Conta, perfil e conteúdo:</strong> enquanto a conta existir.</li>
        <li><strong>Registro do aceite e da autorização do responsável:</strong> enquanto a conta existir, como prova do consentimento (LGPD, art. 8º, § 2º).</li>
        <li><strong>Registros de acesso:</strong> 6 meses (Marco Civil, art. 15).</li>
        <li><strong>Conteúdo denunciado às autoridades:</strong> pelo prazo exigido pela lei ou pela autoridade (ECA Digital, art. 27, § 2º).</li>
        <li><strong>Depois do encerramento da conta:</strong> os dados são eliminados ou anonimizados em até 30 dias. Só guardamos o que a lei manda ou o que for necessário para exercer direitos em processos (LGPD, art. 16).</li>
        <li><strong>Conta recusada pelo responsável ou de quem tem menos de {MIN_AGE} anos:</strong> excluída na hora.</li>
      </ul>
    </Section>

    <Section id="direitos" n="2.8" title="Seus direitos">
      <p>Pelo art. 18 da LGPD, você pode pedir, de graça e a qualquer momento:</p>
      <ul className="legal-rights">
        <li>confirmação de que tratamos seus dados;</li>
        <li>acesso aos dados;</li>
        <li>correção de dados incompletos, inexatos ou desatualizados;</li>
        <li>anonimização, bloqueio ou eliminação de dados desnecessários, excessivos ou tratados em desacordo com a lei;</li>
        <li>portabilidade para outro serviço;</li>
        <li>eliminação dos dados tratados com base no seu consentimento;</li>
        <li>informação sobre com quem compartilhamos seus dados;</li>
        <li>informação sobre a possibilidade de não consentir e as consequências da recusa;</li>
        <li>revogação do consentimento;</li>
        <li>revisão de decisões tomadas só por meios automatizados (art. 20);</li>
        <li>oposição a tratamentos feitos sem consentimento que estejam em desacordo com a lei.</li>
      </ul>
      <p>Para exercer qualquer direito, escreva para {mail} a partir do e-mail da conta. Se você tem de {MIN_AGE} a {LINK_AGE - 1} anos, o pedido também pode partir do e-mail do responsável vinculado. Pedidos de confirmação e de acesso completos são respondidos em até 15 dias (art. 19, II). Se o seu pedido não for atendido, você pode reclamar à {anpd} (art. 18, § 1º).</p>
    </Section>

    <Section id="seguranca" n="2.9" title="Segurança e incidentes">
      <p>Protegemos seus dados com conexão criptografada (HTTPS), senhas com hash, controle de acesso por linha no banco de dados, verificação de e-mail por código, links de responsável guardados só como hash e acesso interno restrito (LGPD, art. 46). Nenhum sistema é 100% invulnerável. Se ocorrer um incidente de segurança que possa causar risco ou dano relevante, comunicamos a ANPD e as pessoas afetadas em até 3 dias úteis, como manda a Resolução CD/ANPD nº 15/2024 (LGPD, art. 48).</p>
    </Section>

    <Section id="cookies" n="2.10" title="Cookies e armazenamento">
      <p>Usamos só cookies e armazenamento local <strong>essenciais</strong>: os que mantêm você logado com segurança, guardam por até 1 hora o registro do aceite feito antes do login social e salvam preferências como volume e configurações. Não usamos cookies de publicidade nem de rastreamento entre sites. Se você bloquear os cookies essenciais no navegador, o login pode não funcionar.</p>
    </Section>

    <Section id="automatizadas" n="2.11" title="Decisões automatizadas">
      <p>O feed e as recomendações usam seus gostos e interações para sugerir conteúdo, e algumas funções usam inteligência artificial para gerar sugestões. Nenhuma decisão sobre os seus direitos é tomada só por meios automatizados: punições de moderação passam por revisão humana quando contestadas. Você pode pedir explicações sobre os critérios e a revisão de qualquer decisão automatizada (LGPD, art. 20).</p>
    </Section>

    <Section id="contato" n="2.12" title="Fale com a gente">
      <p>Dúvidas, pedidos sobre seus dados, contestações e denúncias: {mail}. Autoridade Nacional de Proteção de Dados: <a href="https://www.gov.br/anpd" target="_blank" rel="noreferrer">gov.br/anpd</a>.</p>
    </Section>

    <p className="legal-version">Versão {TERMS_VERSION} · atualizada em {TERMS_UPDATED}</p>
  </div>;
}
