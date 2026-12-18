import { FangWordmark } from '../marrow/FangWordmark';
import styles from './Queue.module.css';

export function QueueBrand({brand}:{brand:string}) {
  if(brand==='FANG')return <FangWordmark className={styles.brandImage}/>;
  if(brand==='ROAM')return <img className={styles.brandImage} src="/drops/queue/brands/roam.svg" alt="ROAM"/>;
  if(brand==='WOKELEY')return <img className={styles.brandImage} src="https://assets.wilderworldinfra.net/clothing/wokeley/wokeley.svg" alt="WOKELEY"/>;
  return <span className={styles.brandText}>{brand}</span>;
}
