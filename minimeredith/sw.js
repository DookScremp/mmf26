// Offline copy for this folder only. It reuses the main app's sw.js, minus the map.
self.SUP_SHARED = '../';
self.SUP_NO_MAP = true;
self.SUP_FILES = ['worm.js', 'dogs.js', 'smoke.js'];
importScripts('../sw.js');
