'use client';
import {motion,type HTMLMotionProps} from 'motion/react';
/** Botão com feedback tátil padrão do Apollux (scale .96 ao tocar). */
export default function TapButton({type='button',...props}:HTMLMotionProps<'button'>){
  return <motion.button type={type} whileTap={props.disabled?undefined:{scale:.96}} {...props}/>;
}
