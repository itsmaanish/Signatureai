// Verify MongoDB connection and sample data
(function() {
  try {
    const dbName = 'signatureai';
    const d = db.getSiblingDB(dbName);
    print('DB:', dbName);

    try {
      print('Collections:');
      printjson(d.getCollectionNames());
    } catch (e) { print('collections error:', e); }

    try { print('users.findOne:'); printjson(d.users.findOne()); } catch (e) { print('users.findOne error:', e); }
    try { print('submissions.findOne:'); printjson(d.submissions.findOne()); } catch (e) { print('submissions.findOne error:', e); }

    try {
      print('\nusers (up to 10):');
      d.users.find().limit(10).forEach(doc => printjson(doc));
    } catch (e) { print('users list error:', e); }

    try {
      print('\nuser_logins (up to 10):');
      d.user_logins.find().limit(10).forEach(doc => printjson(doc));
    } catch (e) { print('user_logins list error:', e); }

    try {
      print('\nsubmissions (up to 10):');
      d.submissions.find().limit(10).forEach(doc => printjson(doc));
    } catch (e) { print('submissions list error:', e); }

    try {
      print('\nverification_events (up to 10):');
      d.verification_events.find().limit(10).forEach(doc => printjson(doc));
    } catch (e) { print('verification_events list error:', e); }

    try {
      print('\nlogin_events (up to 10):');
      d.login_events.find().limit(10).forEach(doc => printjson(doc));
    } catch (e) { print('login_events list error:', e); }
  } catch (err) {
    print('Fatal error in verification script:', err);
  }
})();

