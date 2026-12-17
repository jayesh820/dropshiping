export function GET(){
  return Response.json({store:"Tryrix",catalog:"/shop",settings:"/api/settings/store",accountOrders:"/api/orders/my"});
}
