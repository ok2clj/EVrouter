import Planner from './planner';import {getChatGPTUser,chatGPTSignInPath,chatGPTSignOutPath,standalone} from './chatgpt-auth';
export const dynamic='force-dynamic';
export default async function Page(){const user=await getChatGPTUser();return <Planner user={user?{name:user.displayName,email:user.email,isAdmin:user.isAdmin}:null} localAccounts={standalone} signIn={chatGPTSignInPath('/')} signOut={chatGPTSignOutPath('/')}/>;}
