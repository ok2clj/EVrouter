import {redirect} from 'next/navigation';
import {standalone,getChatGPTUser} from '../chatgpt-auth';
import AuthForm from '../auth-form';
export const dynamic='force-dynamic';
export default async function Account(){if(!standalone)redirect('/');if(!await getChatGPTUser())redirect('/login');return <AuthForm initial="password"/>;}
