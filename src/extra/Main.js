const __rvMain = Component.prototype.renderVals;
Component.prototype.renderVals = function () {
  const v = __rvMain.call(this);
  v.feelings = __D.library.feelings.map((f) => ({ label: f.label, href: '/library/?feeling=' + f.key }));
  v.thanks = __CFG.formsLive
    ? 'Thanks. We read every one, and yours might show up at the top of this page.'
    : "Thanks for trying it. This is a preview, so your question wasn't saved. The form opens when the site launches.";
  return v;
};
