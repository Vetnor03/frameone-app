// After approval, add a Stripe-hosted Payment Link per model. Never put secrets here.
export const models=[
 {size:'28,5″',price:27990,stripe:''},
 {size:'40,5″',price:49990,stripe:''}
];
export function checkout(link:string){return /^https:\/\/buy\.stripe\.com\/[a-zA-Z0-9_]+$/.test(link)?link:null}
