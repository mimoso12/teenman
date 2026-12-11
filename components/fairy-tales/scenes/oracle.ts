// Falas da Apollux AI dentro dos contos: curadoria fixa, sem chamada de rede, para a cena abrir instantânea.
import {pick} from './kit';

const cult = [
  'Chá servido. Sua recomendação cult: "Paprika" (2006), de Satoshi Kon. Sonho dentro de sonho, igual a esta toca.',
  'Recomendação do Chapeleiro: o disco "In the Aeroplane Over the Sea", do Neutral Milk Hotel. Ouça de olhos fechados.',
  'Para depois do chá: "A Viagem de Chihiro" na sessão das duas da manhã. Atrasar é permitido.',
  'Leitura cult: "Coraline", de Neil Gaiman. Outra porta pequena, outro mundo do avesso.',
  'Sua próxima obsessão: "Twin Peaks", temporada 1. Café forte e um coelho a menos.',
  'Recomendação servida: "Labirinto" (1986). Bowie, enigmas e um relógio que bate treze.',
  'No pires de hoje: "Carrie & Lowell", do Sufjan Stevens. Delicado como porcelana lascada.',
  'Para quem caiu na toca: "Brilho Eterno de uma Mente sem Lembranças". Ninguém sai igual.',
];

const mirror = [
  'Espelho, espelho meu: a mais autêntica do feed é quem posta o que ama sem pedir licença.',
  'O espelho viu seu histórico e respondeu: seu gosto não segue tendência, ele inventa uma.',
  'Reflexo do dia: alguém vai descobrir uma música nova por sua causa. Poste.',
  'O espelho não mente: sua playlist de madrugada é a mais bonita do reino.',
  'Meia-noite chegou e o feitiço não quebrou. Na Apollux, o baile continua.',
];

const wishes = [
  'Primeiro desejo: um filme que mude seu ano. Comece por "Moonlight" hoje à noite.',
  'Desejo concedido: um álbum para ouvir inteiro, sem pular faixa. Tente "Blonde", do Frank Ocean.',
  'O gênio sugere: escreva sua primeira resenha na Apollux. Alguém está esperando por ela.',
  'Desejo cultural: um livro curto e inesquecível. "O Pequeno Príncipe", relido com olhos de agora.',
  'Desejo realizado: uma sala ao vivo com gente que gosta do mesmo que você. Abra uma.',
  'O tapete passou e deixou isto: "Persépolis", em quadrinhos, numa tarde só.',
];

export const cultPick = () => pick(cult);
export const mirrorPick = () => pick(mirror);
export const wishPick = () => pick(wishes);
