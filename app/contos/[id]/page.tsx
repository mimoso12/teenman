import {notFound} from 'next/navigation';
import {isOverlayTale,isTaleId,portalTales,taleById} from '../../../lib/fairy-tales';
import PortalScreen from './portal-screen';

export function generateStaticParams(){return portalTales().map(tale=>({id:tale.id}));}

export async function generateMetadata({params}:{params:Promise<{id:string}>}){
  const {id}=await params;
  return {title:isTaleId(id)?taleById(id).title:"Apollux",robots:{index:false}};
}

// Portal de imersão: cada conto que não passa pelo feed ganha uma tela própria.
export default async function TalePortalPage({params}:{params:Promise<{id:string}>}){
  const {id}=await params;
  if(!isTaleId(id)||isOverlayTale(id))notFound();
  return <PortalScreen id={id}/>;
}
