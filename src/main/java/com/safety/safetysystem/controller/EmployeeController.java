package com.safety.safetysystem.controller;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.servlet.ModelAndView;

import com.safety.safetysystem.model.Employee;
import com.safety.safetysystem.model.Incidents;
import com.safety.safetysystem.repo.EmployeeRepo;
import com.safety.safetysystem.repo.IncidentRepo;

@Controller
@RequestMapping("/employee")
public class EmployeeController {

    @Autowired
    EmployeeRepo eoRepo;
    @Autowired
    IncidentRepo ioRepo;
    @RequestMapping("/employeehome")
    public ModelAndView employeehome() {
        return new ModelAndView("employee/employeehome");
    }

    // ✅ Only ONE personaldetails() method
    @RequestMapping("/personaldetails")
    public String personaldetails(Model m) {
        List<Employee> list = eoRepo.findAll();
        m.addAttribute("employees", list);
        return "employee/personaldetails";
    }

    @RequestMapping("/incidentdetails")
    public ModelAndView incidentview(Model m) {
    	
    	  List<Incidents> list = ioRepo.findAll();
          m.addAttribute("incident", list);

    	return new ModelAndView("employee/incidentdetails");
    }
}
