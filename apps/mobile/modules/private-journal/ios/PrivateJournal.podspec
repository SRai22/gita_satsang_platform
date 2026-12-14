Pod::Spec.new do |spec|
  spec.name = 'PrivateJournal'
  spec.version = '1.0.0'
  spec.summary = 'Local encrypted storage for the Satsang private journal'
  spec.homepage = 'https://expo.dev'
  spec.license = { :type => 'Unlicensed' }
  spec.author = 'Gita Satsang Platform'
  spec.source = { :path => '.' }
  spec.platforms = { :ios => '15.1' }
  spec.swift_version = '5.9'
  spec.static_framework = true
  spec.source_files = '**/*.swift'
  spec.dependency 'ExpoModulesCore'
end
