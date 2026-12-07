export default (ctx: any, cfg: any) =>
  (cfg?.roles ?? []).includes(ctx.state.user?.role?.type);
