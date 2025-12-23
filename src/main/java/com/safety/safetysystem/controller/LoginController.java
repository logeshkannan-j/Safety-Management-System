package com.safety.safetysystem.controller;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.servlet.ModelAndView;

@Controller
public class LoginController {

    @RequestMapping("/index")
    public ModelAndView index() {
        return new ModelAndView("index");
    }

    @RequestMapping("/login")
    public ModelAndView login() {
        return new ModelAndView("login");
    }
    
  
    @RequestMapping("/logincheck")
    public String logincheck(HttpServletRequest request) {

        String name = request.getParameter("name");
        String password = request.getParameter("psd");

        if (name.equals("logesh") && password.equals("12345")) {
            
        	
        	return "redirect:/admin/adminpage";
           
        } else {
            return "redirect:/login";
        }
    }

    // Safety Officer Login
    @RequestMapping("/safetyofficerlogin")
    public ModelAndView safetyofficerlogin() {
        return new ModelAndView("safetyofficerlogin");
    }

    @RequestMapping("/safetyofficerlogincheck")
    public String safetyofficerlogincheck(HttpServletRequest request) {

        String name = request.getParameter("name");
        String password = request.getParameter("psd");

        if (name.equals("safety") && password.equals("12345")) {
        	 request.getSession().setAttribute("OFFICER_NAME", name);
            return "redirect:/safetyofficer/safetyofficerhome";
        } else {
            return "redirect:/login";
        }
    }

    // Employee Login
    @RequestMapping("/employeelogin")
    public ModelAndView employeelogin() {
        return new ModelAndView("employeelogin");
    }

    @RequestMapping("/employeelogincheck")
    public String employeelogincheck(HttpServletRequest request) {

        String name = request.getParameter("name");
        String password = request.getParameter("psd");

        if (name.equals("employee") && password.equals("12345")) {
            return "redirect:/employee/employeehome";
        } else {
            return "redirect:/login";
        }
    }
}
