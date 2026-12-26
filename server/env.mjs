import {getServerState} from './state.mjs';
export const env={get VALHALLA_ROUTE_URL(){return process.env.VALHALLA_ROUTE_URL;},get ORS_API_KEY(){return process.env.ORS_API_KEY;},get OSRM_ROUTE_URL(){return process.env.OSRM_ROUTE_URL;},get DB(){return getServerState().db;},get RENAULT_TOKEN_KEY(){return getServerState().key;}};
