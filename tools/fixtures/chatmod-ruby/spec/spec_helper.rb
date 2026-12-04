# frozen_string_literal: true

$LOAD_PATH.unshift(File.expand_path('../lib', __dir__))

require 'chatmod/app'
require 'chatmod/moderation'

# The SDK client is stubbed in every example, so the suite runs with no
# credentials and no network. The gem still has to be installed, because the
# code under test requires it.
RSpec.configure do |config|
  config.expect_with(:rspec) { |c| c.syntax = :expect }
  config.disable_monkey_patching!
end
