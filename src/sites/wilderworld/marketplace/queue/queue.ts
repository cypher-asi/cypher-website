import data from './queue-data.json';

export interface QueuedDrop {
  drop:string;assetId:string;name:string;brand:string;slug:string;category:string;
  description:string;variantId:string;variantName:string;primaryColor:string;
  secondaryColor:string;accentColor:string;primaryMaterial:string;secondaryMaterial:string;accentMaterial:string;
  proposedReleaseDate:string;releaseDate:string;environment:string;priceUsd:number|null;editionCap:number|null;editionId:string|null;
  swatch:string;handoffLabel:string;
}
export const queuedDrops:QueuedDrop[]=data;
export const dropHref=(drop:QueuedDrop)=>'/drop-queue/'+drop.slug;
export const dropHomeHref=(drop:QueuedDrop)=>dropHref(drop)+'/home';
export const dropMedia=(drop:QueuedDrop)=>'/drops/queue/'+drop.drop;
export function findQueuedDrop(slug:string){return queuedDrops.find(d=>d.slug===slug||d.drop===slug);}
export function previewHomeForPath(pathname:string){
  const match=/^\/drop-queue\/([^/]+)(?:\/home)?\/?$/.exec(pathname);
  const drop=match?findQueuedDrop(match[1]):undefined;
  return drop?dropHomeHref(drop):'/';
}
