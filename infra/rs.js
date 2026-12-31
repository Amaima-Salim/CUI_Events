try {
  if (!db.hello().isWritablePrimary) {
    try { rs.status() }
    catch (err) {
      if (err.code !== 94) throw err
      rs.initiate({_id:'rs0',members:[{_id:0,host:'mongo:27017'}]})
    }
    quit(1)
  }
} catch (err) { print(err); quit(1) }
quit(0)
