module.exports = (req, res, next) => {
  const requestPath = req.path;
  res.on('finish', () => {
    console.log(new Date().toISOString(), req.method, requestPath, res.statusCode);
  });
  next();
};
