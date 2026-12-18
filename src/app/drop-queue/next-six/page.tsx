import {notFound} from 'next/navigation';
import QueueDeck from '@/sites/wilderworld/marketplace/queue/QueueDeck';
import {queuedDrops} from '@/sites/wilderworld/marketplace/queue/queue';
export const metadata={title:'December 19–24 Drop Previews · Wilder World',robots:{index:false,follow:false}};
export default function Page(){
  if(process.env.NEXT_PUBLIC_DROP_QUEUE_PREVIEW!=='1')notFound();
  return <QueueDeck drops={queuedDrops.filter(drop=>Number(drop.drop)>=4&&Number(drop.drop)<=9)} title="December 19–24."/>;
}
