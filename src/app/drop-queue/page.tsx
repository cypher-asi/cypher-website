import {notFound} from 'next/navigation';
import QueueDeck from '@/sites/wilderworld/marketplace/queue/QueueDeck';
export const metadata={title:'Drop Previews · Wilder World',robots:{index:false,follow:false}};
export default function Page(){if(process.env.NEXT_PUBLIC_DROP_QUEUE_PREVIEW!=='1')notFound();return <QueueDeck/>;}
