import {redirect} from 'next/navigation';
import {standalone,getChatGPTUser} from '../chatgpt-auth';
import AdminPanel from './panel';
export const dynamic='force-dynamic';
export default async function AdminPage(){
 if(!standalone)redirect('/');
 const user=await getChatGPTUser();if(!user)redirect('/login');
 if(!user.isAdmin)return <main className="auth-page"><section className="panel"><h1>Administrace serveru</h1><p>Přístup je povolen pouze správci serveru.</p><a href="/">Zpět do plánovače</a></section></main>;
 return <AdminPanel/>;
}
