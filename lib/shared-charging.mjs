// Server-wide settings exist only in the standalone runtime.
/** @returns {Promise<{key:string,scope:string}|null>} */
export async function getSharedCharging(){return null;}
export function sharedChargingStatus(){return {configured:false,updatedAt:null};}
