# CPSC 210 Project: Creating a Stock Portfolio Tracker
## SubTitle! Beginner-friendly portfolio tracking, without an annoying spreadsheet!

What this application does:

This is a software application meant for those who are unfamiliar with stock and portfolio mechanics. The user can input their holdings and historical cost, then the application helps the user calculate useful metrics such as current unrealized returns, total porfolio value, portfolio weights, and other useful functions. Again, this software application is meant to be easy to use, with simple but important functions to help the user make investment decisions with real insights.

Who is this application for: 

This application is mainly targeted towards beginner investors as well as investors that have a more sophisticated understanding of portfolio mechanics. While there are several existing applications that help provide portfolio overviews and statistics, this application is meant to be customizable and gives the user direct control over the portfolio math, appealing to investors that don't want to take a brokerages's bundled 
dashboard as a black box.

Why is this application useful:

Investing is a terribly misunderstood life-long skill that many people still believe requires a major in finance to begin. This application serves as easy-to-use alternative to many existing portfolio apps without all the complex data, charts, and information overload. 

## User Interview Section

Interviewee: 3rd year Computer Engineering Student at UBC

What I learned: 

My friend was largely unaware of what investing really is and how to get started. After explaining a rundown of what this application does, he asked a questions about the capabilities of the software. These questions were about knowing the if he made or lost money overall, what he actually owns, if it is bad if he puts all his money into one stock, etc. This helped me learn that my application had to be simple to understand and include explanations on what the functions do itself in plain english, not financial jargon. 

## User Stories 

### Story 1: Viewing the Holdings in My Portfolio

#### Statement: 

As a beginner investor, I want to be able to see the symbols, security names, share counts, and average prices, so I can see what I own at a quick glance

#### Success Criteria 

- Given a portfolio with a 10 shares of NVDA with an average cost of $200 dollars and 5 shares of MSFT with an average cost of $300 dollars, when I view my holdings, I see both holdings with the correct symbol, security name, share count, and average price.

- Given a empty portfolio, when I view my holdings, I see an empty list.

#### Error Criteria 

- Given a portfolio with only NVDA, when I view my holdings for TSLA, I get an error and a message that TSLA does not exist in my porfolio

This file is where you will capture details about your 210 project. 

### Statement 

### Project Specification

The project specifications can be found in [ELMS](https://elms.ltic.ubc.ca/#/2026w1/cpsc-210/project).

### Repository Mechanics

The mechanics of working with this repository can be found in [DEV.md](DEV.md).

For Phase 1 you will mainly edit this file and add new model files to your `src/` directory and test files in your `test/` directory.Most of the provided files will be used in Phase 2 and Phase 3 (specifically the Framework files, described in [FRAMEWORK.md](FRAMEWORK.md)). 

