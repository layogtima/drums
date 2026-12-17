cmake_minimum_required(VERSION 3.22)
project(drums CXX)

set(CMAKE_CXX_STANDARD 17)
find_package(oboe REQUIRED CONFIG)

add_library(drums SHARED engine.cpp speaker.cpp)
target_compile_options(drums PRIVATE -O2 -Wall -Wextra)
target_link_libraries(drums oboe::oboe log)
