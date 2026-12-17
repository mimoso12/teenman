/**
 * Programa de Monetização do Apollux: contrato à parte, aceito na adesão ao programa.
 * As regras de idade e repasse em código ficam em lib/monetization.ts.
 */
import {APOLLUX_SHARE, CREATOR_SHARE, HOLD_DAYS, MIN_PAYOUT_BRL, MONETIZATION_VERSION, PAYOUT_DAY} from '../../lib/monetization';
import {LEGAL_EMAIL} from './legal-content';

const pct = (value: number) => `${Math.round(value * 100)}%`;
const mail = <a href={`mailto:${LEGAL_EMAIL}`}>{LEGAL_EMAIL}</a>;

export const monetizationIndex = [
  {id: 'programa', label: 'Programa de Monetização', items: [
    ['m-adesao', 'Adesão'], ['m-requisitos', 'Quem pode participar'], ['m-idade', 'Regras por idade'],
    ['m-receita', 'Divisão da receita (80/20)'], ['m-pagamentos', 'Pagamentos'], ['m-tributos', 'Tributos'],
    ['m-identificacao', 'Identificação e prevenção à fraude'], ['m-conteudo', 'Conteúdo monetizável'],
    ['m-publicidade', 'Publicidade e parcerias'], ['m-fraude', 'Engajamento inválido'], ['m-suspensao', 'Suspensão e encerramento'],
    ['m-relacao', 'Natureza da relação'], ['m-dados', 'Dados pessoais'], ['m-mudancas', 'Mudanças e foro'],
  ]},
] as const;

function Section({id, n, title, children}: {id: string; n: string; title: string; children: React.ReactNode}) {
  return <section id={id} className="legal-section" aria-labelledby={`${id}-h`}>
    <h3 id={`${id}-h`}><span className="legal-n">{n}</span>{title}</h3>
    {children}
  </section>;
}

export function MonetizationContent() {
  return <div className="legal-doc">
    <div className="legal-tldr">
      <p><strong>Em 30 segundos:</strong></p>
      <ul>
        <li>Você fica com <strong>{pct(CREATOR_SHARE)}</strong> de toda a receita que o seu conteúdo gerar. O Apollux fica com <strong>{pct(APOLLUX_SHARE)}</strong>, e as taxas de pagamento já estão incluídas nessa parte.</li>
        <li><strong>Menos de 13 anos: monetização proibida</strong>, em qualquer tipo de conta.</li>
        <li><strong>13 a 15 anos:</strong> só com responsável vinculado e alvará judicial. O dinheiro vai para a conta do responsável legal ou para a conta indicada pelo juiz.</li>
        <li><strong>16 anos ou mais:</strong> você monetiza em seu nome e recebe na sua própria conta. O dinheiro é seu.</li>
        <li>Pagamento mensal até o dia {PAYOUT_DAY}, a partir de R$ {MIN_PAYOUT_BRL}, com os tributos exigidos por lei.</li>
      </ul>
    </div>

    <h2 id="programa" className="legal-part"><span>Contrato do criador</span>Programa de Monetização do Apollux</h2>

    <Section id="m-adesao" n="M.1" title="Adesão">
      <p>O Programa de Monetização é um contrato à parte, que complementa os Termos de Uso, a Política de Privacidade e as Regras da Comunidade. A adesão é voluntária e eletrônica: você lê este documento, aceita e assina eletronicamente, com validade jurídica (Medida Provisória nº 2.200-2/2001, art. 10, § 2º). Guardamos a versão aceita, a data e a hora. Se houver conflito, as regras mais protetivas a crianças e adolescentes prevalecem.</p>
    </Section>

    <Section id="m-requisitos" n="M.2" title="Quem pode participar">
      <p>Além das regras de idade do item M.3, para participar você precisa:</p>
      <ul>
        <li>ter conta ativa há pelo menos 30 dias, com a idade comprovada (Termos, item 1.5);</li>
        <li>concluir a identificação do item M.7;</li>
        <li>não ter recebido punição grave ou gravíssima nos últimos 90 dias (Regras, item 3.13);</li>
        <li>ter conta bancária ou chave Pix na titularidade exigida no item M.5;</li>
        <li>morar no Brasil e ter CPF ou CNPJ regular.</li>
      </ul>
      <p>Podemos recusar ou adiar uma adesão que não cumpra esses requisitos, sempre informando o motivo.</p>
    </Section>

    <Section id="m-idade" n="M.3" title="Regras por idade">
      <div className="legal-ages">
        <div className="legal-age is-blocked"><strong>Menos de 13</strong><span>Proibido, em qualquer conta.</span></div>
        <div className="legal-age is-linked"><strong>13 a 15</strong><span>Com responsável e alvará. Recebe pela conta do responsável legal ou a indicada pelo juiz.</span></div>
        <div className="legal-age"><strong>16 e 17</strong><span>Em nome próprio, na própria conta.</span></div>
        <div className="legal-age"><strong>18 ou mais</strong><span>Pessoa física ou jurídica.</span></div>
      </div>

      <p><strong>Menos de 13 anos: proibição total.</strong> No Apollux, nenhum conteúdo de criança com menos de 13 anos pode ser monetizado ou impulsionado. Isso vale para qualquer tipo de conta: pessoal, Empresa ou Artista mirim. Também vale para conteúdo de adultos ou de empresas que explore de forma habitual a imagem ou a rotina de uma criança dessa idade. Ela pode aparecer, mas esse conteúdo não gera receita. Essa regra é do Apollux e é mais rígida que a lei, que admite exceções com alvará. Nós optamos por não admiti-las, para proteger integralmente a criança (Constituição Federal, art. 227; ECA, arts. 4º, 17 e 18; LGPD, art. 14).</p>

      <p><strong>De 13 a 15 anos: com responsável e alvará.</strong> Antes dos 16 anos, qualquer trabalho é proibido, salvo como aprendiz a partir dos 14 (Constituição Federal, art. 7º, XXXIII). A atividade artística remunerada só é admitida com autorização judicial individual (ECA, art. 149, II; Convenção nº 138 da OIT, art. 8º). A regulamentação do ECA Digital (Decreto nº 12.880/2026) e a Resolução CNJ nº 687/2026 exigem alvará para conteúdo monetizado ou impulsionado com a imagem de crianças e adolescentes. Por isso, a monetização só é liberada se:</p>
      <ul>
        <li>a conta estiver vinculada a um responsável legal com autorização confirmada (Termos, item 1.3);</li>
        <li>houver <strong>alvará judicial vigente</strong> autorizando a atividade, enviado e conferido por nós. As condições do alvará, como horários, limites e frequência escolar, prevalecem sobre estas regras;</li>
        <li>a adesão for assinada pelo <strong>responsável legal</strong>, que representa o adolescente (Código Civil, arts. 1.634, VII, e 1.690).</li>
      </ul>
      <p>Os pagamentos vão para a conta indicada no alvará, que pode ser uma conta judicial ou em nome do adolescente. Se o alvará não indicar conta, o pagamento vai para uma conta bancária de titularidade do <strong>responsável legal vinculado</strong>: a mãe, o pai ou o tutor que autorizou a conta, no CPF dele. O dinheiro pertence ao adolescente, e o responsável o administra no interesse dele (Código Civil, arts. 1.689 a 1.691), prestando contas sempre que o juiz pedir. Quando o alvará vence ou é revogado, a monetização é suspensa até a apresentação de um novo.</p>

      <p><strong>16 e 17 anos: independência financeira no programa.</strong> A partir dos 16 anos, o adolescente participa em nome próprio, recebe em conta bancária no próprio CPF e decide sobre o próprio canal. Os valores que ele ganha com essa atividade são dele e não ficam sob a administração nem o usufruto dos pais (Código Civil, art. 1.693, II). A única participação do responsável é na assinatura da adesão: como a pessoa de 16 ou 17 anos ainda é relativamente incapaz, ela assina com a assistência do responsável legal (Código Civil, art. 4º, I), uma única vez. Quem for emancipado e comprovar a emancipação dispensa essa assistência (Código Civil, art. 5º, parágrafo único). Se a lei ou o juízo da infância exigirem alvará no caso concreto, ele também é condição. Até os 18 anos, não é monetizável conteúdo que envolva atividade perigosa, insalubre ou noturna (Constituição Federal, art. 7º, XXXIII).</p>

      <p><strong>18 anos ou mais.</strong> Participação plena, como pessoa física ou jurídica (MEI ou empresa).</p>
    </Section>

    <Section id="m-receita" n="M.4" title="Divisão da receita (80/20)">
      <p>A receita do programa inclui o que fãs e marcas pagam pelo seu conteúdo dentro do Apollux: apoios e assinaturas de fãs, gorjetas e presentes nas salas ao vivo, conteúdos pagos, parcerias intermediadas pelo Apollux e a participação em receitas de publicidade, quando houver.</p>
      <ul>
        <li><strong>O Apollux fica com {pct(APOLLUX_SHARE)} da receita bruta</strong> de cada transação, ou seja, do valor pago pelo fã ou pela marca. Essa parte já cobre as taxas dos meios de pagamento e os custos de operação.</li>
        <li><strong>Você fica com {pct(CREATOR_SHARE)}</strong>, descontados apenas os tributos que a lei manda reter (item M.6).</li>
        <li>No seu painel, cada valor aparece separado: bruto, parte do Apollux, retenções e líquido.</li>
        <li>Transações estornadas, canceladas ou contestadas (chargeback) saem da receita, e a divisão é refeita.</li>
        <li>O percentual só muda com aviso de 30 dias, e nunca de forma retroativa (item M.14).</li>
      </ul>
      <p>Parcerias que você fecha diretamente com marcas, fora do Apollux, não passam pelo programa nem pela divisão, mas precisam seguir o item M.9.</p>
    </Section>

    <Section id="m-pagamentos" n="M.5" title="Pagamentos">
      <ul>
        <li>A receita de cada transação fica em reserva por {HOLD_DAYS} dias, para cobrir estornos e fraudes.</li>
        <li>O saldo liberado é pago todo mês, até o dia {PAYOUT_DAY} do mês seguinte, por Pix ou transferência, em reais.</li>
        <li>Saldos abaixo de R$ {MIN_PAYOUT_BRL} acumulam para o mês seguinte.</li>
        <li>A conta de destino precisa ser da mesma titularidade do CPF ou CNPJ cadastrado. De 13 a 15 anos, é a conta do item M.3. Não pagamos a terceiros.</li>
        <li>Se os dados bancários estiverem errados, o valor volta para o seu saldo e é pago no ciclo seguinte, depois da correção.</li>
        <li>Saldos legítimos ficam à disposição mesmo depois do encerramento da conta ou do programa.</li>
      </ul>
    </Section>

    <Section id="m-tributos" n="M.6" title="Tributos">
      <p>Fazemos as retenções e os recolhimentos de tributos e contribuições exigidos pela legislação brasileira e enviamos todo ano o informe de rendimentos. Você é responsável por declarar seus rendimentos no Imposto de Renda e, se for pessoa jurídica, por emitir a nota fiscal correspondente. No caso de adolescentes, cabe ao responsável cuidar das obrigações fiscais. A declaração pode ser feita como dependente ou em nome próprio, conforme as regras da Receita Federal.</p>
    </Section>

    <Section id="m-identificacao" n="M.7" title="Identificação e prevenção à fraude">
      <p>Para pagar com segurança e cumprir a lei, pedimos de quem recebe: nome completo, CPF ou CNPJ, data de nascimento, endereço, dados bancários e um documento oficial com foto. De 13 a 15 anos, pedimos esses dados do responsável legal e o alvará. Podemos conferir esses dados em bases oficiais.</p>
      <p>Para prevenir lavagem de dinheiro e fraudes, monitoramos transações atípicas, como valores incompatíveis com o público da conta, apoios circulares entre contas ou pagamentos com meios de terceiros. Podemos suspender pagamentos suspeitos (item M.11) e comunicar as autoridades quando a lei exigir (Lei nº 9.613/1998).</p>
    </Section>

    <Section id="m-conteudo" n="M.8" title="Conteúdo monetizável">
      <p>Só é monetizável o conteúdo que segue as Regras da Comunidade (Parte 3 dos Termos). Além disso, <strong>não geram receita</strong>:</p>
      <ul>
        <li>conteúdo com criança com menos de 13 anos como protagonista ou de forma habitual (item M.3);</li>
        <li>qualquer conteúdo que erotize crianças ou adolescentes, o que também é motivo de banimento e comunicação às autoridades (ECA Digital, art. 23; ECA, arts. 240 e 241-A a 241-E);</li>
        <li>apostas, jogos de azar e bets, inclusive divulgação (Lei nº 14.790/2023);</li>
        <li>bebidas alcoólicas, cigarros e produtos de tabaco, armas e outros produtos proibidos ou restritos a menores (Lei nº 9.294/1996);</li>
        <li>promessas de ganho fácil, pirâmides financeiras e investimentos sem autorização (Lei nº 1.521/1951);</li>
        <li>conteúdo de terceiros sem licença, como filmes, músicas e transmissões de outras pessoas (Lei nº 9.610/1998);</li>
        <li>violência gráfica, desafios perigosos e conteúdo que explore sofrimento.</li>
      </ul>
    </Section>

    <Section id="m-publicidade" n="M.9" title="Publicidade e parcerias">
      <ul>
        <li>Todo conteúdo pago, patrocinado ou com produto recebido de marca precisa ser identificado de forma clara, com o marcador &quot;Parceria paga&quot; ou &quot;#publi&quot; (Código de Defesa do Consumidor, art. 36; Código Brasileiro de Autorregulamentação Publicitária).</li>
        <li>É proibida publicidade enganosa ou abusiva, inclusive a que se aproveita da inexperiência de crianças (CDC, art. 37, § 2º; Resolução Conanda nº 163/2014).</li>
        <li>Criadores com menos de 18 anos não podem fazer publicidade de produtos proibidos ou impróprios para a idade deles.</li>
        <li>O Apollux não direciona publicidade a crianças e adolescentes com base em perfil comportamental ou análise emocional (ECA Digital, arts. 22 e 26). Por isso, a receita de anúncios exibidos a esse público pode ser menor.</li>
        <li>Você responde pelo que afirma sobre produtos e serviços que divulga (CDC, arts. 30 e 37).</li>
      </ul>
    </Section>

    <Section id="m-fraude" n="M.10" title="Engajamento inválido">
      <p>É proibido gerar receita de forma artificial, por exemplo com robôs, compra de seguidores ou de visualizações, apoios feitos por você mesmo ou por contas combinadas, várias contas para a mesma pessoa ou troca de apoios. A receita obtida assim é anulada. Se já tiver sido paga, é descontada de pagamentos futuros ou cobrada de volta, e a participação no programa pode ser encerrada. Você pode contestar pelo {mail}.</p>
    </Section>

    <Section id="m-suspensao" n="M.11" title="Suspensão, retenção e encerramento">
      <ul>
        <li>Se você violar este programa ou as Regras, podemos desmonetizar o conteúdo, suspender a participação ou encerrá-la, de forma proporcional à gravidade (Regras, item 3.13).</li>
        <li>Só retemos os valores ligados à suspeita de fraude ou à violação. Avisamos o motivo em até 5 dias úteis e decidimos em até 30 dias. Valores legítimos continuam sendo pagos.</li>
        <li>Toda decisão pode ser contestada pelo {mail}, com revisão humana (ECA Digital, art. 30).</li>
        <li>Você pode sair do programa quando quiser. O saldo legítimo é pago no ciclo seguinte.</li>
        <li>O Apollux pode encerrar ou mudar o programa com aviso de 30 dias, pagando os saldos legítimos.</li>
      </ul>
    </Section>

    <Section id="m-relacao" n="M.12" title="Natureza da relação">
      <p>A participação no programa não cria vínculo de emprego, sociedade, agência ou representação entre você e o Apollux. Você atua com autonomia, decide o que publica e responde pelo seu conteúdo, pelos contratos que fecha com marcas e pelas suas obrigações fiscais. O Apollux não é parte dos contratos entre criadores e marcas fechados fora da plataforma. Nada neste programa limita direitos garantidos pelo Código de Defesa do Consumidor, quando ele for aplicável.</p>
    </Section>

    <Section id="m-dados" n="M.13" title="Dados pessoais">
      <p>Tratamos os dados de identificação, fiscais e bancários dos itens M.5 a M.7 para executar o programa (LGPD, art. 7º, V) e cumprir obrigações legais tributárias e de prevenção à lavagem de dinheiro (art. 7º, II). Compartilhamos esses dados só com a instituição de pagamento que faz os repasses, com bancos e com a Receita Federal e outras autoridades, quando exigido. Os registros fiscais e de pagamentos são guardados pelo prazo da legislação tributária, em regra 5 anos (Código Tributário Nacional, arts. 173 e 174), mesmo depois do encerramento da conta. O resto segue a Política de Privacidade (Parte 2 dos Termos).</p>
    </Section>

    <Section id="m-mudancas" n="M.14" title="Mudanças e foro">
      <p>Mudanças neste programa são avisadas com pelo menos 30 dias de antecedência e não afetam valores já gerados. Se você não concordar, pode sair antes de a mudança valer. Este contrato segue a lei brasileira. Fica eleito o foro do domicílio do criador ou, se ele for adolescente, o do domicílio do adolescente.</p>
    </Section>

    <p className="legal-version">Programa de Monetização · versão {MONETIZATION_VERSION}</p>
  </div>;
}
