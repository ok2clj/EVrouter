import {redirect} from 'next/navigation';
import {standalone} from '../chatgpt-auth';
import AuthForm from '../auth-form';
export const dynamic='force-dynamic';
export default function Logout(){if(!standalone)redirect('/');return <AuthForm initial="logout"/>;}
