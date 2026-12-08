import {getServerState} from './state.mjs';
export const env={get DB(){return getServerState().db;},get RENAULT_TOKEN_KEY(){return getServerState().key;}};
