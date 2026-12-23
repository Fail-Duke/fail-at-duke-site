const __rvShare = Component.prototype.renderVals;
Component.prototype.renderVals = function () {
  const v = __rvShare.call(this);
  v.thanksTitle = __CFG.formsLive ? "Thank you. It's with us now." : 'Thanks for trying it.';
  v.thanksBody = __CFG.formsLive
    ? "A student on our team will read it before it goes up. If you left an email, we'll write if we have a question."
    : "This is a preview, so nothing you entered was saved. Sharing opens when the site launches.";
  return v;
};
