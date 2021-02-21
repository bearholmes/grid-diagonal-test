var gulp = require('gulp');
var webserver = require('gulp-webserver');
var path = require('path');

gulp.task('webserver', function() {
  gulp.src(path.resolve(__dirname, 'src'))
    .pipe(webserver({
      livereload: true,
      directoryListing: {enable: true, path: '/src'},
      open: false
    }));
});

gulp.task( 'default', gulp.series(['webserver']));