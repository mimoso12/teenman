'use client';
import type {ReactNode} from 'react';
import {MotionConfig,motion,type Variants} from 'motion/react';

export const spring = {type: 'spring', stiffness: 320, damping: 28} as const;
const container: Variants = {hidden: {}, show: {transition: {staggerChildren: .09, delayChildren: .05}}};
const item: Variants = {hidden: {opacity: 0, y: 22}, show: {opacity: 1, y: 0, transition: spring}};

export function Stagger({children, className, as = 'div'}: {children: ReactNode; className?: string; as?: 'div' | 'section' | 'main'}) {
  const Tag = motion[as];
  return <MotionConfig reducedMotion="user"><Tag className={className} variants={container} initial="hidden" animate="show">{children}</Tag></MotionConfig>;
}
export function StaggerItem({children, className}: {children: ReactNode; className?: string}) {
  return <motion.div className={className} variants={item}>{children}</motion.div>;
}
