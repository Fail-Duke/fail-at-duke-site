Component.prototype.feelings = function () { return __D.library.feelings.map((f) => [f.key, f.label]); };
Component.prototype.entries = function () {
  return __D.library.entries.map((e) => ({ q: e.q, title: e.title, meta: e.meta, f: e.feelings, href: '/library/' + e.slug + '/' }));
};
Component.prototype.componentDidMount = function () {
  try {
    const k = new URLSearchParams(location.search).get('feeling');
    if (k && __D.library.feelings.some((f) => f.key === k)) this.setState({ sel: k });
  } catch (e) {}
};
