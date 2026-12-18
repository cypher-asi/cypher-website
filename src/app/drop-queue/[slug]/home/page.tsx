import {notFound} from 'next/navigation';
import QueueHomepage from '@/sites/wilderworld/marketplace/queue/QueueHomepage';
import {findQueuedDrop} from '@/sites/wilderworld/marketplace/queue/queue';
type Props={params:Promise<{slug:string}>};
export async function generateMetadata({params}:Props){const d=findQueuedDrop((await params).slug);return {title:d?d.brand+' '+d.name+' · Wilder World':'Drop not found',description:d?.description,robots:{index:false,follow:false}};}
export default async function Page({params}:Props){if(process.env.NEXT_PUBLIC_DROP_QUEUE_PREVIEW!=='1')notFound();const d=findQueuedDrop((await params).slug);if(!d)notFound();return <QueueHomepage drop={d}/>;}
